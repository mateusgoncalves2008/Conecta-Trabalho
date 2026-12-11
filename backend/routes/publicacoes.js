const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const ffmpegStatic = require('ffmpeg-static');

const FFMPEG_PATH = process.env.FFMPEG_PATH || ffmpegStatic || 'ffmpeg';
let activeVideoConversions = 0;
const MAX_ACTIVE_VIDEO_CONVERSIONS = 1;

const runFfmpeg = (args, timeoutMs = 180000) => new Promise((resolve, reject) => {
  const child = spawn(FFMPEG_PATH, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill('SIGKILL');
  }, timeoutMs);
  child.stderr.on('data', chunk => {
    stderr += chunk.toString();
    if (stderr.length > 30000) stderr = stderr.slice(-30000);
  });
  child.once('error', error => {
    clearTimeout(timer);
    reject(error);
  });
  child.once('close', code => {
    clearTimeout(timer);
    if (timedOut) return reject(Object.assign(new Error('A conversão do vídeo excedeu o tempo permitido.'), { statusCode: 408 }));
    if (code !== 0) return reject(Object.assign(new Error('O FFmpeg não conseguiu processar o vídeo.'), { statusCode: 400, ffmpegDetails: stderr.slice(-4000) }));
    resolve(stderr);
  });
});

const probeVideoDuration = async inputPath => {
  const output = await runFfmpeg(['-hide_banner', '-protocol_whitelist', 'file,pipe,data', '-i', inputPath, '-t', '0', '-f', 'null', '-'], 30000);
  const match = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(output);
  if (!match) throw Object.assign(new Error('Não foi possível identificar a duração real do vídeo.'), { statusCode: 400 });
  const duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  if (!Number.isFinite(duration) || duration <= 0) throw Object.assign(new Error('A duração do vídeo é inválida.'), { statusCode: 400 });
  if (duration > MAX_VIDEO_SECONDS) throw Object.assign(new Error('O vídeo deve ter no máximo 60 segundos.'), { statusCode: 400 });
  return Number(duration.toFixed(2));
};

const convertVideoToMp4 = (inputPath, outputPath) => runFfmpeg([
  '-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file,pipe,data',
  '-i', inputPath, '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn',
  '-map_metadata', '-1', '-map_chapters', '-1', '-vf', 'scale=1920:1920:force_original_aspect_ratio=decrease:force_divisible_by=2', '-c:v', 'libx264', '-preset', 'veryfast',
  '-crf', '23', '-pix_fmt', 'yuv420p', '-threads', '2', '-c:a', 'aac', '-b:a', '128k',
  '-movflags', '+faststart', '-f', 'mp4', outputPath
]);
const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { rateLimit } = require('express-rate-limit');

const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_BYTES = 150 * 1024 * 1024;
const MAX_VIDEO_SECONDS = 60;
const MAX_DESCRIPTION_LENGTH = 4000;
const ALLOWED_REACTIONS = ['❤️'];
const REPORT_REASONS = [
  'Conteúdo ofensivo ou discriminatório',
  'Informação falsa ou enganosa',
  'Spam ou publicidade inadequada',
  'Conteúdo impróprio',
  'Fraude ou tentativa de golpe',
  'Outro motivo'
];
const MIME_TYPES = {
  'image/jpeg': { kind: 'image', extension: 'jpg' },
  'image/png': { kind: 'image', extension: 'png' },
  'image/webp': { kind: 'image', extension: 'webp' },
  'video/mp4': { kind: 'video', extension: 'mp4' },
  'video/quicktime': { kind: 'video', extension: 'mov' },
  'video/webm': { kind: 'video', extension: 'webm' },
  'video/x-matroska': { kind: 'video', extension: 'mkv' },
  'video/x-msvideo': { kind: 'video', extension: 'avi' },
  'video/x-ms-wmv': { kind: 'video', extension: 'wmv' },
  'video/x-flv': { kind: 'video', extension: 'flv' },
  'video/mpeg': { kind: 'video', extension: 'mpeg' },
  'video/x-m4v': { kind: 'video', extension: 'm4v' },
  'video/3gpp': { kind: 'video', extension: '3gp' },
  'video/ogg': { kind: 'video', extension: 'ogv' },
  'video/mp2t': { kind: 'video', extension: 'ts' }
};

const createPublicacoesRouter = ({ pool, s3, storageBucket, imageReference, profileSchemaReady }) => {
  const router = express.Router();
  const publicationSchemaReady = pool.query([
    'CREATE TABLE IF NOT EXISTS publicacoes (id BIGSERIAL PRIMARY KEY, autor_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, descricao TEXT NOT NULL DEFAULT \'\', criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW())',
    'CREATE INDEX IF NOT EXISTS idx_publicacoes_data ON publicacoes (criada_em DESC)',
    'CREATE INDEX IF NOT EXISTS idx_publicacoes_autor_data ON publicacoes (autor_id, criada_em DESC)',
    'CREATE TABLE IF NOT EXISTS publicacao_midias (id BIGSERIAL PRIMARY KEY, publicacao_id BIGINT REFERENCES publicacoes(id) ON DELETE CASCADE, autor_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, storage_key TEXT NOT NULL UNIQUE, tipo VARCHAR(10) NOT NULL CHECK (tipo IN (\'image\',\'video\')), mime_type VARCHAR(40) NOT NULL, tamanho_bytes BIGINT NOT NULL CHECK (tamanho_bytes > 0), duracao_segundos NUMERIC(6,2), ordem SMALLINT NOT NULL DEFAULT 0, legendas_status VARCHAR(20) NOT NULL DEFAULT \'nao_solicitada\', legendas_vtt TEXT, legendas_erro TEXT, criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW())',
    'ALTER TABLE publicacao_midias ADD COLUMN IF NOT EXISTS legendas_status VARCHAR(20) NOT NULL DEFAULT \'nao_solicitada\'',
    'ALTER TABLE publicacao_midias ADD COLUMN IF NOT EXISTS legendas_vtt TEXT',
    'ALTER TABLE publicacao_midias ADD COLUMN IF NOT EXISTS legendas_erro TEXT',
    'CREATE TABLE IF NOT EXISTS publicacao_legendas_jobs (id BIGSERIAL PRIMARY KEY, midia_id BIGINT NOT NULL UNIQUE REFERENCES publicacao_midias(id) ON DELETE CASCADE, status VARCHAR(20) NOT NULL DEFAULT \'pendente\' CHECK (status IN (\'pendente\',\'processando\',\'concluida\',\'erro\')), tentativas SMALLINT NOT NULL DEFAULT 0, disponivel_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), iniciado_em TIMESTAMPTZ, erro TEXT, criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW())',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_legendas_jobs_fila ON publicacao_legendas_jobs (status, disponivel_em, id)',
    "UPDATE publicacao_midias SET legendas_status='pendente' WHERE tipo='video' AND publicacao_id IS NOT NULL AND legendas_status='nao_solicitada'",
    "INSERT INTO publicacao_legendas_jobs (midia_id) SELECT id FROM publicacao_midias WHERE tipo='video' AND publicacao_id IS NOT NULL AND legendas_status='pendente' ON CONFLICT (midia_id) DO NOTHING",
    'CREATE INDEX IF NOT EXISTS idx_publicacao_midias_post ON publicacao_midias (publicacao_id, ordem)',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_midias_staging ON publicacao_midias (autor_id, criada_em) WHERE publicacao_id IS NULL',
    'CREATE TABLE IF NOT EXISTS publicacao_reacoes (publicacao_id BIGINT NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE, usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, emoji VARCHAR(16) NOT NULL, criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (publicacao_id, usuario_id))',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_reacoes_post ON publicacao_reacoes (publicacao_id)',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_reacoes_usuario_post ON publicacao_reacoes (usuario_id, publicacao_id)',
    'CREATE TABLE IF NOT EXISTS publicacao_visualizacoes (publicacao_id BIGINT NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE, usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, visualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (publicacao_id, usuario_id))',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_visualizacoes_post ON publicacao_visualizacoes (publicacao_id)',
    "UPDATE publicacao_reacoes SET emoji='❤️' WHERE emoji <> '❤️'",
    'CREATE TABLE IF NOT EXISTS publicacao_denuncias (id BIGSERIAL PRIMARY KEY, publicacao_id BIGINT NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE, denunciante_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, motivo VARCHAR(100) NOT NULL, detalhe VARCHAR(500), status VARCHAR(20) NOT NULL DEFAULT \'pendente\' CHECK (status IN (\'pendente\',\'em_analise\',\'resolvida\',\'descartada\')), criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE (publicacao_id, denunciante_id))',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_denuncias_status_data ON publicacao_denuncias (status, criada_em DESC)',
    'CREATE TABLE IF NOT EXISTS publicacoes_salvas (publicacao_id BIGINT NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE, usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, salva_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (publicacao_id, usuario_id))',
    'CREATE INDEX IF NOT EXISTS idx_publicacoes_salvas_usuario_data ON publicacoes_salvas (usuario_id, salva_em DESC)',
    'CREATE TABLE IF NOT EXISTS publicacao_comentarios (id BIGSERIAL PRIMARY KEY, publicacao_id BIGINT NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE, usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, comentario_pai_id BIGINT REFERENCES publicacao_comentarios(id) ON DELETE CASCADE, comentario TEXT NOT NULL, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), removido_em TIMESTAMPTZ)',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_comentarios_post_data ON publicacao_comentarios (publicacao_id, criado_em, id)',
    'CREATE INDEX IF NOT EXISTS idx_publicacao_comentarios_parent ON publicacao_comentarios (comentario_pai_id, criado_em, id)'
  ].join(';'));
  const schemaReady = profileSchemaReady ? Promise.all([profileSchemaReady, publicationSchemaReady]) : publicationSchemaReady;

  const formatVttTime = seconds => {
    const totalMs = Math.max(0, Math.round(Number(seconds || 0) * 1000));
    const hours = Math.floor(totalMs / 3600000);
    const minutes = Math.floor((totalMs % 3600000) / 60000);
    const secs = Math.floor((totalMs % 60000) / 1000);
    const millis = totalMs % 1000;
    return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' +
      String(secs).padStart(2, '0') + '.' + String(millis).padStart(3, '0');
  };

  const buildWebVtt = segments => {
    const cues = (Array.isArray(segments) ? segments : []).filter(segment =>
      Number.isFinite(Number(segment.start)) && Number.isFinite(Number(segment.end)) &&
      Number(segment.end) > Number(segment.start) && String(segment.text || '').trim()
    ).map(segment => {
      const text = String(segment.text).trim().replace(/-->/g, '—>').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return formatVttTime(segment.start) + ' --> ' + formatVttTime(segment.end) + '\n' + text;
    });
    return cues.length ? 'WEBVTT\n\n' + cues.join('\n\n') + '\n' : '';
  };

  let captionWorkerRunning = false;
  const processCaptionJob = async () => {
    if (captionWorkerRunning || !process.env.OPENAI_API_KEY || !s3) return;
    captionWorkerRunning = true;
    let tempDir = null;
    let job = null;
    try {
      await schemaReady;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          "UPDATE publicacao_legendas_jobs SET status='pendente', iniciado_em=NULL, disponivel_em=NOW(), atualizada_em=NOW() WHERE status='processando' AND iniciado_em < NOW() - INTERVAL '10 minutes'"
        );
        const claimed = await client.query(
          "SELECT id,midia_id,tentativas FROM publicacao_legendas_jobs WHERE status='pendente' AND disponivel_em<=NOW() AND tentativas<3 ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1"
        );
        if (claimed.rowCount) {
          job = claimed.rows[0];
          await client.query(
            "UPDATE publicacao_legendas_jobs SET status='processando',tentativas=tentativas+1,iniciado_em=NOW(),atualizada_em=NOW() WHERE id=$1",
            [job.id]
          );
          await client.query("UPDATE publicacao_midias SET legendas_status='processando',legendas_erro=NULL WHERE id=$1", [job.midia_id]);
        }
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      if (!job) return;

      const mediaResult = await pool.query(
        "SELECT id,storage_key,duracao_segundos FROM publicacao_midias WHERE id=$1 AND tipo='video'",
        [job.midia_id]
      );
      if (!mediaResult.rowCount) throw new Error('O vídeo não foi encontrado para gerar legendas.');
      tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'conecta-legendas-'));
      const videoPath = path.join(tempDir, 'video.mp4');
      const audioPath = path.join(tempDir, 'audio.mp3');
      const stored = await s3.send(new GetObjectCommand({ Bucket: storageBucket, Key: mediaResult.rows[0].storage_key }));
      if (!stored.Body) throw new Error('Não foi possível baixar o vídeo do armazenamento.');
      await pipeline(stored.Body, fs.createWriteStream(videoPath, { flags: 'wx' }));
      try {
        await runFfmpeg([
          '-hide_banner','-loglevel','error','-y','-i',videoPath,'-map','0:a:0',
          '-vn','-ac','1','-ar','16000','-b:a','48k','-f','mp3',audioPath
        ], 60000);
      } catch (error) {
        if (/matches no streams|does not contain any stream|does not contain any audio/i.test(String(error.ffmpegDetails || error.message))) {
          await pool.query("UPDATE publicacao_midias SET legendas_status='sem_fala',legendas_vtt=NULL,legendas_erro=NULL WHERE id=$1", [job.midia_id]);
          await pool.query("UPDATE publicacao_legendas_jobs SET status='concluida',erro=NULL,atualizada_em=NOW() WHERE id=$1", [job.id]);
          return;
        }
        throw error;
      }
      const audio = await fs.promises.readFile(audioPath);
      if (!audio.length) {
        await pool.query("UPDATE publicacao_midias SET legendas_status='sem_fala',legendas_vtt=NULL WHERE id=$1", [job.midia_id]);
        await pool.query("UPDATE publicacao_legendas_jobs SET status='concluida',atualizada_em=NOW() WHERE id=$1", [job.id]);
        return;
      }
      const formData = new FormData();
      formData.append('file', new Blob([audio], { type: 'audio/mpeg' }), 'audio.mp3');
      formData.append('model', 'gpt-transcribe');
      formData.append('response_format', 'verbose_json');
      formData.append('timestamp_granularities[]', 'segment');
      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY },
        body: formData,
        signal: AbortSignal.timeout(120000)
      });
      if (!response.ok) {
        const details = await response.text();
        throw new Error('Serviço de legendas retornou HTTP ' + response.status + ': ' + details.slice(0, 500));
      }
      const transcript = await response.json();
      const vtt = buildWebVtt(transcript.segments);
      if (!vtt) {
        await pool.query("UPDATE publicacao_midias SET legendas_status='sem_fala',legendas_vtt=NULL,legendas_erro=NULL WHERE id=$1", [job.midia_id]);
        await pool.query("UPDATE publicacao_legendas_jobs SET status='concluida',atualizada_em=NOW() WHERE id=$1", [job.id]);
        return;
      }
      await pool.query(
        "UPDATE publicacao_midias SET legendas_status='pronta',legendas_vtt=$1,legendas_erro=NULL WHERE id=$2",
        [vtt, job.midia_id]
      );
      await pool.query("UPDATE publicacao_legendas_jobs SET status='concluida',erro=NULL,atualizada_em=NOW() WHERE id=$1", [job.id]);
    } catch (error) {
      console.error('Falha ao gerar legendas automáticas:', error.message);
      if (job) {
        const attempts = Number(job.tentativas || 0) + 1;
        const final = attempts >= 3;
        await pool.query(
          "UPDATE publicacao_legendas_jobs SET status=$1,disponivel_em=NOW()+INTERVAL '30 seconds',iniciado_em=NULL,erro=$2,atualizada_em=NOW() WHERE id=$3",
          [final ? 'erro' : 'pendente', String(error.message).slice(0, 1000), job.id]
        ).catch(() => {});
        if (final) await pool.query(
          "UPDATE publicacao_midias SET legendas_status='erro',legendas_erro=$1 WHERE id=$2",
          [String(error.message).slice(0, 500), job.midia_id]
        ).catch(() => {});
      }
    } finally {
      if (tempDir) await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
      captionWorkerRunning = false;
    }
  };
  const captionWorkerTimer = setInterval(() => { void processCaptionJob(); }, 5000);
  captionWorkerTimer.unref?.();
  void schemaReady.then(() => processCaptionJob()).catch(error => console.error('Não foi possível iniciar a fila de legendas:', error.message));
  const member = (req, res, next) => {
    const user = req.session.user;
    if (!user) return res.status(401).json({ erro: 'Faça login para continuar.' });
    if (!['candidato', 'empresa'].includes(user.tipo)) return res.status(403).json({ erro: 'Somente candidatos e empresas podem interagir com as publicações.' });
    if (user.tipo === 'empresa' && !user.emailVerificado) return res.status(403).json({ erro: 'Confirme o e-mail da empresa para continuar.' });
    next();
  };
  const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const uploadLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 25,
    standardHeaders: 'draft-7', legacyHeaders: false,
    message: { erro: 'Muitos arquivos enviados. Aguarde alguns minutos.' }
  });
  const isValidSignature = (buffer, mime) => {
    if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (mime === 'image/webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    if (['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/3gpp'].includes(mime)) return buffer.toString('ascii', 4, 8) === 'ftyp';
    if (mime === 'video/webm' || mime === 'video/x-matroska') return buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    if (mime === 'video/x-msvideo') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'AVI ';
    if (mime === 'video/x-flv') return buffer.toString('ascii', 0, 3) === 'FLV';
    if (mime === 'video/x-ms-wmv') return buffer.subarray(0, 4).equals(Buffer.from([0x30, 0x26, 0xb2, 0x75]));
    if (mime === 'video/mpeg') return buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x01 && [0xb3, 0xba, 0xb8].includes(buffer[3]);
    if (mime === 'video/ogg') return buffer.toString('ascii', 0, 4) === 'OggS';
    if (mime === 'video/mp2t') return buffer[0] === 0x47;
    return false;
  };
  const mediaUrl = id => '/api/publicacoes/midia/' + encodeURIComponent(id);
  let lastStagingCleanupAt = 0;
  let stagingCleanupRunning = false;

  const scheduleStagingCleanup = () => {
    const now = Date.now();
    if (!s3 || stagingCleanupRunning || now - lastStagingCleanupAt < 15 * 60 * 1000) return;
    lastStagingCleanupAt = now;
    stagingCleanupRunning = true;
    setImmediate(async () => {
      try {
        const expired = await pool.query(
          "SELECT id,storage_key FROM publicacao_midias WHERE publicacao_id IS NULL AND criada_em < NOW() - INTERVAL '24 hours' ORDER BY criada_em LIMIT 50"
        );
        for (const item of expired.rows) {
          try {
            await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: item.storage_key }));
            await pool.query('DELETE FROM publicacao_midias WHERE id=$1 AND publicacao_id IS NULL', [item.id]);
          } catch (error) {
            console.warn('Não foi possível limpar uma mídia temporária:', error.message);
          }
        }
      } catch (error) {
        console.warn('Não foi possível iniciar a limpeza de mídias temporárias:', error.message);
      } finally {
        stagingCleanupRunning = false;
      }
    });
  };

  router.get('/empresa/:id', asyncRoute(async (req, res) => {
    await schemaReady;
    const companyId = Number(req.params.id);
    if (!Number.isSafeInteger(companyId) || companyId < 1) return res.status(400).json({ erro: 'Empresa inválida.' });
    const company = await pool.query("SELECT id FROM usuarios WHERE id=$1 AND tipo='empresa'", [companyId]);
    if (!company.rowCount) return res.status(404).json({ erro: 'Empresa não encontrada.' });
    const posts = await pool.query(
      'SELECT p.id,p.descricao,p.criada_em,COUNT(v.usuario_id)::int AS visualizacoes,(SELECT COUNT(*)::int FROM publicacao_reacoes r WHERE r.publicacao_id=p.id) AS total_curtidas,EXISTS(SELECT 1 FROM publicacao_reacoes r WHERE r.publicacao_id=p.id AND r.usuario_id=$2) AS minha_curtida,(p.autor_id=$3) AS minha FROM publicacoes p LEFT JOIN publicacao_visualizacoes v ON v.publicacao_id=p.id WHERE p.autor_id=$1 GROUP BY p.id ORDER BY p.criada_em DESC,p.id DESC',
      [companyId, req.session.user?.id || null, req.session.user?.id || null]
    );
    if (!posts.rowCount) return res.json({ publicacoes: [] });
    const ids = posts.rows.map(post => post.id);
    const media = await pool.query(
      'SELECT id,publicacao_id,tipo,mime_type,ordem,legendas_status FROM publicacao_midias WHERE publicacao_id=ANY($1::bigint[]) ORDER BY ordem,id',
      [ids]
    );
    const mediaByPost = new Map();
    for (const item of media.rows) {
      if (!mediaByPost.has(item.publicacao_id)) mediaByPost.set(item.publicacao_id, []);
      mediaByPost.get(item.publicacao_id).push({ id: item.id, tipo: item.tipo, mimeType: item.mime_type, ordem: item.ordem, legendasStatus: item.legendas_status, legendasUrl: item.legendas_status === 'pronta' ? mediaUrl(item.id) + '/legendas' : null, url: mediaUrl(item.id) });
    }
    res.json({ publicacoes: posts.rows.map(post => ({
      id: post.id, descricao: post.descricao, criadaEm: post.criada_em,
      visualizacoes: Number(post.visualizacoes || 0),
      reacoes: Number(post.total_curtidas || 0) ? [{ emoji: '❤️', total: Number(post.total_curtidas) }] : [],
      minhaCurtida: Boolean(post.minha_curtida), minha: Boolean(post.minha),
      midias: mediaByPost.get(post.id) || []
    })) });
  }));

  router.post('/:id/visualizacao', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    const result = await pool.query(
      'INSERT INTO publicacao_visualizacoes (publicacao_id,usuario_id) SELECT p.id,$2 FROM publicacoes p WHERE p.id=$1 AND p.autor_id<>$2 ON CONFLICT (publicacao_id,usuario_id) DO NOTHING RETURNING publicacao_id',
      [id, req.session.user.id]
    );
    const total = await pool.query('SELECT COUNT(*)::int AS total FROM publicacao_visualizacoes WHERE publicacao_id=$1', [id]);
    res.json({ sucesso: true, registrada: result.rowCount > 0, visualizacoes: Number(total.rows[0]?.total || 0) });
  }));

  const getCaptionMedia = async id => pool.query(
    "SELECT m.legendas_status,m.legendas_vtt,u.tipo AS autor_tipo FROM publicacao_midias m JOIN publicacoes p ON p.id=m.publicacao_id JOIN usuarios u ON u.id=p.autor_id WHERE m.id=$1 AND m.tipo='video'",
    [id]
  );
  const canReadCaptionMedia = (req, media) => {
    if (!req.session.user && media.autor_tipo !== 'empresa') return false;
    if (req.session.user && (!['candidato', 'empresa'].includes(req.session.user.tipo) ||
      (req.session.user.tipo === 'empresa' && !req.session.user.emailVerificado))) return false;
    return true;
  };

  router.get('/midia/:id/legendas-status', asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(404).end();
    const result = await getCaptionMedia(id);
    if (!result.rowCount || !canReadCaptionMedia(req, result.rows[0])) return res.status(404).end();
    res.json({
      status: result.rows[0].legendas_status,
      url: result.rows[0].legendas_status === 'pronta' ? mediaUrl(id) + '/legendas' : null
    });
  }));

  router.get('/midia/:id/legendas', asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(404).end();
    const result = await getCaptionMedia(id);
    if (!result.rowCount || !canReadCaptionMedia(req, result.rows[0]) || result.rows[0].legendas_status !== 'pronta' || !result.rows[0].legendas_vtt) {
      return res.status(404).end();
    }
    res.set('Content-Type', 'text/vtt; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(result.rows[0].legendas_vtt);
  }));

  router.get('/midia/:id', asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(404).end();
    const result = await pool.query(
      'SELECT m.storage_key,m.mime_type,u.tipo AS autor_tipo FROM publicacao_midias m JOIN publicacoes p ON p.id=m.publicacao_id JOIN usuarios u ON u.id=p.autor_id WHERE m.id=$1',
      [id]
    );
    if (!result.rowCount || !s3) return res.status(404).end();

    // Publicações de empresas também aparecem em seus perfis públicos.
    // Por isso, a mídia dessas publicações precisa poder ser carregada sem login.
    if (!req.session.user && result.rows[0].autor_tipo !== 'empresa') {
      return res.status(401).end();
    }
    if (req.session.user) {
      if (!['candidato', 'empresa'].includes(req.session.user.tipo)) {
        return res.status(403).end();
      }
      if (req.session.user.tipo === 'empresa' && !req.session.user.emailVerificado) {
        return res.status(403).end();
      }
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader && !/^bytes=\d*-\d*$/.test(rangeHeader)) return res.status(416).end();
    const object = await s3.send(new GetObjectCommand({
      Bucket: storageBucket,
      Key: result.rows[0].storage_key,
      ...(rangeHeader ? { Range: rangeHeader } : {})
    }));
    res.status(rangeHeader ? 206 : 200);
    res.set({
      'Content-Type': result.rows[0].mime_type,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800'
    });
    if (object.ContentLength != null) res.set('Content-Length', String(object.ContentLength));
    if (object.ContentRange) res.set('Content-Range', object.ContentRange);
    if (object.Body && typeof object.Body.pipe === 'function') return object.Body.pipe(res);
    if (object.Body && typeof object.Body.transformToByteArray === 'function') return res.send(Buffer.from(await object.Body.transformToByteArray()));
    return res.status(502).end();
  }));

  router.get('/salvas', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 30);
    const cursor = Number(req.query.cursor) || 0;
    const category = ['posts','videos'].includes(req.query.categoria) ? req.query.categoria : 'tudo';
    if (!Number.isSafeInteger(cursor) || cursor < 0) return res.status(400).json({ erro: 'Página inválida.' });
    const result = await pool.query("SELECT p.id,p.descricao,p.criada_em,sv.salva_em,u.id AS autor_id,COALESCE(NULLIF(u.nome_empresa,''),NULLIF(u.nome_fantasia,''),u.nome) AS nome_exibicao,u.tipo,u.titulo_profissional,u.foto_perfil,u.visibilidade_foto FROM publicacoes_salvas sv JOIN publicacoes p ON p.id=sv.publicacao_id JOIN usuarios u ON u.id=p.autor_id WHERE sv.usuario_id=$1 AND ($2='tudo' OR ($2='videos' AND EXISTS(SELECT 1 FROM publicacao_midias m WHERE m.publicacao_id=p.id AND m.tipo='video')) OR ($2='posts' AND NOT EXISTS(SELECT 1 FROM publicacao_midias m WHERE m.publicacao_id=p.id AND m.tipo='video'))) ORDER BY sv.salva_em DESC LIMIT $3 OFFSET $4", [req.session.user.id,category,limit+1,cursor]);
    const rows = result.rows.slice(0,limit);
    const ids = rows.map(row => row.id);
    const media = ids.length ? await pool.query('SELECT id,publicacao_id,tipo,mime_type,legendas_status FROM publicacao_midias WHERE publicacao_id=ANY($1::bigint[]) ORDER BY ordem,id',[ids]) : {rows:[]};
    const output = [];
    for (const row of rows) {
      const items = [];
      for (const item of media.rows) if (String(item.publicacao_id)===String(row.id)) items.push({id:item.id,tipo:item.tipo,mimeType:item.mime_type,legendasStatus:item.legendas_status,url:mediaUrl(item.id)});
      const visible = String(req.session.user.id)===String(row.autor_id) || row.visibilidade_foto==='todos' || row.visibilidade_foto==='usuarios';
      output.push({id:row.id,descricao:row.descricao,criadaEm:row.criada_em,salvaEm:row.salva_em,autor:{id:row.autor_id,nome:row.nome_exibicao,tipo:row.tipo,tituloProfissional:row.titulo_profissional,foto:visible?imageReference(row.autor_id,'foto_perfil',row.foto_perfil):null},midias:items,minhaSalva:true,minha:String(req.session.user.id)===String(row.autor_id),reacoes:[],minhaCurtida:false,totalComentarios:0});
    }
    res.set('Cache-Control','private, no-store');
    res.json({publicacoes:output,proximoCursor:result.rows.length>limit?cursor+limit:null});
  }));
  router.get('/', member, asyncRoute(async (req, res) => {
    await schemaReady;
    scheduleStagingCleanup();
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 30);
    const cursor = Number(req.query.cursor) || 0;
    if (!Number.isSafeInteger(cursor) || cursor < 0) return res.status(400).json({ erro: 'Página inválida.' });
    const followingOnly = req.query.seguindo === '1';
    const search = String(req.query.q || '').trim().slice(0, 100);
    if (followingOnly && !req.session.user) return res.status(401).json({ erro: 'Faça login para ver os perfis que você segue.' });
    const posts = await pool.query(
      `SELECT p.id,p.descricao,p.criada_em,u.id AS autor_id,u.nome,u.tipo,u.titulo_profissional,COALESCE(NULLIF(u.nome_empresa,''),NULLIF(u.nome_fantasia,''),u.nome) AS nome_exibicao,u.foto_perfil,u.visibilidade_foto,(SELECT COUNT(*)::int FROM empresas_seguidoras es WHERE es.empresa_id=u.id) AS total_seguidores,EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.empresa_id=u.id AND es.usuario_id=$3) AS seguindo FROM publicacoes p JOIN usuarios u ON u.id=p.autor_id WHERE (NOT $4::boolean OR EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.usuario_id=$3 AND es.empresa_id=p.autor_id)) AND ($5='' OR p.descricao ILIKE '%' || $5 || '%' OR COALESCE(NULLIF(u.nome_empresa,''),NULLIF(u.nome_fantasia,''),u.nome) ILIKE '%' || $5 || '%') ORDER BY p.criada_em DESC,p.id DESC LIMIT $1 OFFSET $2`,
      [limit + 1, cursor, req.session.user?.id || null, followingOnly, search]
    );
    const hasMore = posts.rows.length > limit;
    const rows = posts.rows.slice(0, limit);
    if (!rows.length) return res.json({ publicacoes: [], proximoCursor: null });
    const ids = rows.map(post => post.id);
    const [mediaResult, reactionResult, myReactionResult, mySavedResult, commentCountResult] = await Promise.all([
      pool.query('SELECT id,publicacao_id,tipo,mime_type,tamanho_bytes,duracao_segundos,ordem,legendas_status FROM publicacao_midias WHERE publicacao_id=ANY($1::bigint[]) ORDER BY ordem,id', [ids]),
      pool.query('SELECT publicacao_id,emoji,COUNT(*)::int AS total FROM publicacao_reacoes WHERE publicacao_id=ANY($1::bigint[]) GROUP BY publicacao_id,emoji ORDER BY emoji', [ids]),
      req.session.user ? pool.query('SELECT publicacao_id FROM publicacao_reacoes WHERE usuario_id=$1 AND publicacao_id=ANY($2::bigint[])', [req.session.user.id, ids]) : Promise.resolve({ rows: [] }),
      req.session.user ? pool.query('SELECT publicacao_id FROM publicacoes_salvas WHERE usuario_id=$1 AND publicacao_id=ANY($2::bigint[])', [req.session.user.id, ids]) : Promise.resolve({ rows: [] }),
      pool.query('SELECT publicacao_id,COUNT(*)::int AS total FROM publicacao_comentarios WHERE publicacao_id=ANY($1::bigint[]) AND removido_em IS NULL GROUP BY publicacao_id', [ids])
    ]);
    const mediaByPost = new Map();
    for (const media of mediaResult.rows) {
      if (!mediaByPost.has(media.publicacao_id)) mediaByPost.set(media.publicacao_id, []);
      mediaByPost.get(media.publicacao_id).push({
        id: media.id, tipo: media.tipo, mimeType: media.mime_type,
        tamanhoBytes: Number(media.tamanho_bytes),
        duracaoSegundos: media.duracao_segundos ? Number(media.duracao_segundos) : null,
        ordem: media.ordem, legendasStatus: media.legendas_status, legendasUrl: media.legendas_status === 'pronta' ? mediaUrl(media.id) + '/legendas' : null, url: mediaUrl(media.id)
      });
    }
    const reactionsByPost = new Map();
    for (const reaction of reactionResult.rows) {
      if (!reactionsByPost.has(reaction.publicacao_id)) reactionsByPost.set(reaction.publicacao_id, []);
      reactionsByPost.get(reaction.publicacao_id).push({ emoji: reaction.emoji, total: reaction.total });
    }
    const myReactions = new Set(myReactionResult.rows.map(item => String(item.publicacao_id)));
    const mySaved = new Set(mySavedResult.rows.map(item => String(item.publicacao_id)));
    const commentCounts = new Map(commentCountResult.rows.map(item => [String(item.publicacao_id), Number(item.total || 0)]));
    res.json({
      publicacoes: rows.map(post => ({
        id: post.id, descricao: post.descricao, criadaEm: post.criada_em,
        autor: {
          id: post.autor_id, nome: post.nome_exibicao, tipo: post.tipo,
          tituloProfissional: post.titulo_profissional,
          totalSeguidores: Number(post.total_seguidores || 0),
          seguindo: Boolean(post.seguindo),
          foto: (String(req.session.user?.id) === String(post.autor_id) || post.visibilidade_foto === 'todos' || (post.visibilidade_foto === 'usuarios' && req.session.user)) ? imageReference(post.autor_id, 'foto_perfil', post.foto_perfil) : null
        },
        midias: mediaByPost.get(post.id) || [],
        reacoes: reactionsByPost.get(post.id) || [],
        minhaCurtida: myReactions.has(String(post.id)),
        minhaSalva: mySaved.has(String(post.id)),
        totalComentarios: commentCounts.get(String(post.id)) || 0,
        minha: Boolean(req.session.user && String(req.session.user.id) === String(post.autor_id))
      })),
      proximoCursor: hasMore ? cursor + limit : null
    });
  }));

  router.get('/:id/comentarios', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const postId = Number(req.params.id);
    if (!Number.isSafeInteger(postId) || postId < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    const post = await pool.query('SELECT id,autor_id FROM publicacoes WHERE id=$1', [postId]);
    if (!post.rowCount) return res.status(404).json({ erro: 'Publicação não encontrada.' });
    const result = await pool.query(
      `SELECT c.id,c.publicacao_id,c.usuario_id,c.comentario_pai_id,c.comentario,c.criado_em,c.atualizado_em,c.removido_em,
        u.nome,COALESCE(NULLIF(u.nome_empresa,''),NULLIF(u.nome_fantasia,''),u.nome) AS nome_exibicao,u.tipo,u.foto_perfil,u.visibilidade_foto
       FROM publicacao_comentarios c JOIN usuarios u ON u.id=c.usuario_id
       WHERE c.publicacao_id=$1 AND c.removido_em IS NULL
       ORDER BY c.criado_em ASC,c.id ASC LIMIT 300`,
      [postId]
    );
    res.json({ comentarios: result.rows.map(row => ({
      id: row.id, publicacaoId: row.publicacao_id, comentarioPaiId: row.comentario_pai_id,
      comentario: row.removido_em ? '' : row.comentario, removido: Boolean(row.removido_em),
      criadoEm: row.criado_em, atualizadoEm: row.atualizado_em,
      autor: {
        id: row.usuario_id, nome: row.nome_exibicao, tipo: row.tipo,
        foto: (String(req.session.user.id) === String(row.usuario_id) || row.visibilidade_foto === 'todos' || row.visibilidade_foto === 'usuarios') ? imageReference(row.usuario_id, 'foto_perfil', row.foto_perfil) : null
      },
      podeEditar: !row.removido_em && String(req.session.user.id) === String(row.usuario_id),
      podeExcluir: !row.removido_em && (String(req.session.user.id) === String(row.usuario_id) || String(req.session.user.id) === String(post.rows[0].autor_id))
    })) });
  }));

  router.post('/:id/comentarios', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const postId = Number(req.params.id);
    const body = String(req.body?.comentario || '').trim();
    const parentId = req.body?.comentarioPaiId == null || req.body?.comentarioPaiId === '' ? null : Number(req.body.comentarioPaiId);
    if (!Number.isSafeInteger(postId) || postId < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    if (!body || body.length > 2000) return res.status(400).json({ erro: 'O comentário deve ter entre 1 e 2.000 caracteres.' });
    if (parentId !== null && (!Number.isSafeInteger(parentId) || parentId < 1)) return res.status(400).json({ erro: 'Comentário de resposta inválido.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const post = await client.query('SELECT id FROM publicacoes WHERE id=$1 FOR SHARE', [postId]);
      if (!post.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ erro: 'Publicação não encontrada.' });
      }
      if (parentId !== null) {
        const parent = await client.query('SELECT id,comentario_pai_id FROM publicacao_comentarios WHERE id=$1 AND publicacao_id=$2 AND removido_em IS NULL FOR SHARE', [parentId, postId]);
        if (!parent.rowCount || parent.rows[0].comentario_pai_id !== null) {
          await client.query('ROLLBACK');
          return res.status(400).json({ erro: 'Só é possível responder a um comentário principal desta publicação.' });
        }
      }
      const inserted = await client.query(
        'INSERT INTO publicacao_comentarios (publicacao_id,usuario_id,comentario_pai_id,comentario) VALUES ($1,$2,$3,$4) RETURNING id,publicacao_id,usuario_id,comentario_pai_id,comentario,criado_em,atualizado_em',
        [postId, req.session.user.id, parentId, body]
      );
      await client.query('COMMIT');
      const row = inserted.rows[0];
      const user = await pool.query("SELECT id,nome,COALESCE(NULLIF(nome_empresa,''),NULLIF(nome_fantasia,''),nome) AS nome_exibicao,tipo,foto_perfil,visibilidade_foto FROM usuarios WHERE id=$1", [req.session.user.id]);
      const author = user.rows[0];
      res.status(201).json({ comentario: {
        id: row.id, publicacaoId: row.publicacao_id, comentarioPaiId: row.comentario_pai_id,
        comentario: row.comentario, criadoEm: row.criado_em, atualizadoEm: row.atualizado_em,
        removido: false, podeEditar: true, podeExcluir: true,
        autor: { id: author.id, nome: author.nome_exibicao, tipo: author.tipo,
          foto: imageReference(author.id, 'foto_perfil', author.foto_perfil) }
      }});
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }));

  router.put('/:id/comentarios/:comentarioId', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const postId = Number(req.params.id), commentId = Number(req.params.comentarioId);
    const body = String(req.body?.comentario || '').trim();
    if (!Number.isSafeInteger(postId) || postId < 1 || !Number.isSafeInteger(commentId) || commentId < 1) return res.status(400).json({ erro: 'Comentário inválido.' });
    if (!body || body.length > 2000) return res.status(400).json({ erro: 'O comentário deve ter entre 1 e 2.000 caracteres.' });
    const result = await pool.query(
      'UPDATE publicacao_comentarios SET comentario=$1,atualizado_em=NOW() WHERE id=$2 AND publicacao_id=$3 AND usuario_id=$4 AND removido_em IS NULL RETURNING id,comentario,atualizado_em',
      [body, commentId, postId, req.session.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ erro: 'Comentário não encontrado ou você não tem permissão para editá-lo.' });
    res.json({ sucesso: true, comentario: result.rows[0] });
  }));

  router.delete('/:id/comentarios/:comentarioId', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const postId = Number(req.params.id), commentId = Number(req.params.comentarioId);
    if (!Number.isSafeInteger(postId) || postId < 1 || !Number.isSafeInteger(commentId) || commentId < 1) return res.status(400).json({ erro: 'Comentário inválido.' });
    const result = await pool.query(
      `WITH RECURSIVE alvo AS (
         SELECT c.id FROM publicacao_comentarios c
         WHERE c.id=$1 AND c.publicacao_id=$2 AND c.removido_em IS NULL
           AND (c.usuario_id=$3 OR EXISTS (SELECT 1 FROM publicacoes p WHERE p.id=c.publicacao_id AND p.autor_id=$3))
       ), arvore AS (
         SELECT id FROM alvo
         UNION ALL
         SELECT c.id FROM publicacao_comentarios c
         INNER JOIN arvore a ON c.comentario_pai_id=a.id
       ), apagados AS (
         DELETE FROM publicacao_comentarios WHERE id IN (SELECT id FROM arvore)
         RETURNING id
       )
       SELECT COUNT(*)::int AS removidos FROM apagados`,
      [commentId, postId, req.session.user.id]
    );
    const removidos = Number(result.rows[0]?.removidos || 0);
    if (!removidos) return res.status(404).json({ erro: 'Comentário não encontrado ou você não tem permissão para removê-lo.' });
    res.json({ sucesso: true, removidos });
  }));

  router.post('/:id/salvar', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    const post = await pool.query('SELECT id FROM publicacoes WHERE id=$1', [id]);
    if (!post.rowCount) return res.status(404).json({ erro: 'Publicação não encontrada.' });
    await pool.query('INSERT INTO publicacoes_salvas (publicacao_id,usuario_id) VALUES ($1,$2) ON CONFLICT (publicacao_id,usuario_id) DO NOTHING', [id, req.session.user.id]);
    res.json({ sucesso: true, salva: true });
  }));

  router.delete('/:id/salvar', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    await pool.query('DELETE FROM publicacoes_salvas WHERE publicacao_id=$1 AND usuario_id=$2', [id, req.session.user.id]);
    res.json({ sucesso: true, salva: false });
  }));

  router.post('/upload', member, uploadLimit, asyncRoute(async (req, res) => {
    await schemaReady;
    if (!s3) return res.status(503).json({ erro: 'O armazenamento de arquivos não está configurado no servidor.' });
    const mime = String(req.headers['x-media-mime'] || '').toLowerCase();
    const media = MIME_TYPES[mime];
    const kind = String(req.headers['x-media-kind'] || '');
    const length = Number(req.headers['content-length']);
    if (!media || media.kind !== kind) return res.status(400).json({ erro: 'Formato de arquivo não permitido.' });
    if (!Number.isSafeInteger(length) || length < 12) return res.status(400).json({ erro: 'Não foi possível identificar o tamanho do arquivo.' });
    const maxBytes = kind === 'image' ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES;
    if (length > maxBytes) return res.status(413).json({ erro: kind === 'image' ? 'Cada foto pode ter no máximo 20 MB.' : 'Cada vídeo pode ter no máximo 150 MB.' });

    const createValidator = () => {
      let inspected = false;
      let prefix = Buffer.alloc(0);
      let received = 0;
      return new Transform({
        transform(chunk, _encoding, callback) {
          received += chunk.length;
          if (received > length || received > maxBytes) {
            const error = new Error('O arquivo ultrapassou o tamanho permitido.');
            error.statusCode = 413;
            return callback(error);
          }
          if (!inspected) {
            prefix = Buffer.concat([prefix, chunk]);
            if (prefix.length < 12) return callback();
            if (!isValidSignature(prefix, mime)) {
              const error = new Error('O conteúdo enviado não corresponde ao formato informado.');
              error.statusCode = 400;
              return callback(error);
            }
            inspected = true;
            this.push(prefix);
            prefix = Buffer.alloc(0);
          } else {
            this.push(chunk);
          }
          callback();
        },
        flush(callback) {
          if (!inspected || received !== length) {
            const error = new Error('O arquivo enviado está incompleto ou inválido.');
            error.statusCode = 400;
            return callback(error);
          }
          callback();
        }
      });
    };

    if (kind === 'video') {
      if (activeVideoConversions >= MAX_ACTIVE_VIDEO_CONVERSIONS) {
        return res.status(429).json({ erro: 'Já existe um vídeo sendo processado. Aguarde um instante e tente novamente.' });
      }
      activeVideoConversions += 1;
      let tempDir = null;
      let key = null;
      try {
        tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'conecta-video-'));
        const inputPath = path.join(tempDir, 'original.' + media.extension);
        const outputPath = path.join(tempDir, 'convertido.mp4');
        await pipeline(req, createValidator(), fs.createWriteStream(inputPath, { flags: 'wx' }));
        const duration = await probeVideoDuration(inputPath);
        await convertVideoToMp4(inputPath, outputPath);
        const outputStats = await fs.promises.stat(outputPath);
        if (!outputStats.size || outputStats.size > MAX_VIDEO_BYTES) {
          return res.status(413).json({ erro: 'O vídeo convertido ultrapassou o limite de 150 MB.' });
        }
        key = 'publicacoes/temporarios/' + req.session.user.id + '/' + crypto.randomUUID() + '.mp4';
        await s3.send(new PutObjectCommand({
          Bucket: storageBucket, Key: key, Body: fs.createReadStream(outputPath),
          ContentLength: outputStats.size, ContentType: 'video/mp4', CacheControl: 'public, max-age=86400'
        }));
        const saved = await pool.query(
          'INSERT INTO publicacao_midias (autor_id,storage_key,tipo,mime_type,tamanho_bytes,duracao_segundos) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,tipo,mime_type,tamanho_bytes,duracao_segundos',
          [req.session.user.id, key, 'video', 'video/mp4', outputStats.size, duration]
        );
        const item = saved.rows[0];
        res.status(201).json({
          sucesso: true,
          midia: {
            id: item.id, tipo: item.tipo, mimeType: item.mime_type,
            tamanhoBytes: Number(item.tamanho_bytes),
            duracaoSegundos: item.duracao_segundos ? Number(item.duracao_segundos) : null,
            url: mediaUrl(item.id)
          }
        });
      } catch (error) {
        if (key) {
          try { await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: key })); } catch {}
        }
        if (error.statusCode) return res.status(error.statusCode).json({
          erro: error.statusCode === 400 && error.ffmpegDetails
            ? 'Não foi possível converter este vídeo. Verifique se o arquivo está íntegro e tente outro.'
            : error.message
        });
        if (error.code === 'ENOENT') return res.status(503).json({ erro: 'O conversor de vídeos não está disponível no servidor.' });
        throw error;
      } finally {
        activeVideoConversions = Math.max(0, activeVideoConversions - 1);
        if (tempDir) await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
      }
      return;
    }

    const key = 'publicacoes/temporarios/' + req.session.user.id + '/' + crypto.randomUUID() + '.' + media.extension;
    try {
      const validator = createValidator();
      const upload = s3.send(new PutObjectCommand({
        Bucket: storageBucket, Key: key, Body: validator,
        ContentLength: length, ContentType: mime, CacheControl: 'public, max-age=86400'
      }));
      req.pipe(validator);
      await upload;
      const saved = await pool.query(
        'INSERT INTO publicacao_midias (autor_id,storage_key,tipo,mime_type,tamanho_bytes,duracao_segundos) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,tipo,mime_type,tamanho_bytes,duracao_segundos',
        [req.session.user.id, key, kind, mime, length, null]
      );
      const item = saved.rows[0];
      res.status(201).json({
        sucesso: true,
        midia: {
          id: item.id, tipo: item.tipo, mimeType: item.mime_type,
          tamanhoBytes: Number(item.tamanho_bytes),
          duracaoSegundos: null,
          url: mediaUrl(item.id)
        }
      });
    } catch (error) {
      try { await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: key })); } catch {}
      if (error.statusCode) return res.status(error.statusCode).json({ erro: error.message });
      throw error;
    }
  }));
  router.delete('/upload/:id', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Arquivo inválido.' });
    const found = await pool.query(
      'SELECT storage_key FROM publicacao_midias WHERE id=$1 AND autor_id=$2 AND publicacao_id IS NULL',
      [id, req.session.user.id]
    );
    if (!found.rowCount) return res.status(404).json({ erro: 'Arquivo temporário não encontrado.' });
    if (!s3) return res.status(503).json({ erro: 'O armazenamento de arquivos não está configurado.' });
    await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: found.rows[0].storage_key }));
    await pool.query('DELETE FROM publicacao_midias WHERE id=$1 AND autor_id=$2 AND publicacao_id IS NULL', [id, req.session.user.id]);
    res.json({ sucesso: true });
  }));

  router.post('/', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const description = typeof req.body.descricao === 'string' ? req.body.descricao.trim() : '';
    const mediaIds = Array.isArray(req.body.midias) ? [...new Set(req.body.midias.map(Number).filter(id => Number.isSafeInteger(id) && id > 0))] : [];
    if (description.length > MAX_DESCRIPTION_LENGTH) return res.status(400).json({ erro: 'O título e a descrição juntos podem ter no máximo 4.000 caracteres.' });
    if (!mediaIds.length || mediaIds.length > 10) return res.status(400).json({ erro: 'Adicione de 1 a 10 fotos ou um vídeo.' });
    const client = await pool.connect();
    let post;
    try {
      await client.query('BEGIN');
      const mediaResult = await client.query(
        'SELECT id,tipo FROM publicacao_midias WHERE id=ANY($1::bigint[]) AND autor_id=$2 AND publicacao_id IS NULL FOR UPDATE',
        [mediaIds, req.session.user.id]
      );
      if (mediaResult.rowCount !== mediaIds.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ erro: 'Uma ou mais mídias expiraram. Selecione os arquivos novamente.' });
      }
      const kinds = new Set(mediaResult.rows.map(item => item.tipo));
      if (kinds.size !== 1 || (kinds.has('video') && mediaIds.length !== 1)) {
        await client.query('ROLLBACK');
        return res.status(400).json({ erro: 'Uma publicação aceita até 10 fotos ou somente 1 vídeo.' });
      }
      const inserted = await client.query('INSERT INTO publicacoes (autor_id,descricao) VALUES ($1,$2) RETURNING id,descricao,criada_em', [req.session.user.id, description]);
      post = inserted.rows[0];
      await client.query(
        'UPDATE publicacao_midias SET publicacao_id=$1,ordem=ordered.ordem_numero FROM (SELECT id,(ROW_NUMBER() OVER (ORDER BY array_position($2::bigint[],id))-1)::smallint AS ordem_numero FROM publicacao_midias WHERE id=ANY($2::bigint[])) ordered WHERE publicacao_midias.id=ordered.id',
        [post.id, mediaIds]
      );
      await client.query(
        "INSERT INTO publicacao_legendas_jobs (midia_id) SELECT id FROM publicacao_midias WHERE id=ANY($1::bigint[]) AND tipo='video' ON CONFLICT (midia_id) DO NOTHING",
        [mediaIds]
      );
      await client.query(
        "UPDATE publicacao_midias SET legendas_status='pendente' WHERE id=ANY($1::bigint[]) AND tipo='video' AND legendas_status='nao_solicitada'",
        [mediaIds]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    res.status(201).json({ sucesso: true, publicacao: post });
  }));

  router.delete('/:id', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const post = await client.query('SELECT id FROM publicacoes WHERE id=$1 AND autor_id=$2 FOR UPDATE', [id, req.session.user.id]);
      if (!post.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ erro: 'Publicação não encontrada ou você não tem permissão para excluí-la.' });
      }
      const media = await client.query('SELECT storage_key FROM publicacao_midias WHERE publicacao_id=$1', [id]);
      for (const item of media.rows) {
        if (!s3) throw new Error('O armazenamento de arquivos não está configurado.');
        await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: item.storage_key }));
      }
      await client.query('DELETE FROM publicacoes WHERE id=$1', [id]);
      await client.query('COMMIT');
      res.json({ sucesso: true });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  router.put('/:id/reacao', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    const emoji = typeof req.body.emoji === 'string' ? req.body.emoji : '';
    if (!Number.isSafeInteger(id) || id < 1 || !ALLOWED_REACTIONS.includes(emoji)) return res.status(400).json({ erro: 'Escolha uma reação válida.' });
    const post = await pool.query('SELECT id FROM publicacoes WHERE id=$1', [id]);
    if (!post.rowCount) return res.status(404).json({ erro: 'Publicação não encontrada.' });
    const result = await pool.query(
      'INSERT INTO publicacao_reacoes (publicacao_id,usuario_id,emoji) VALUES ($1,$2,$3) ON CONFLICT (publicacao_id,usuario_id) DO UPDATE SET emoji=EXCLUDED.emoji,criada_em=NOW() RETURNING emoji',
      [id, req.session.user.id, emoji]
    );
    res.json({ sucesso: true, emoji: result.rows[0].emoji });
  }));

  router.delete('/:id/reacao', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Publicação inválida.' });
    await pool.query('DELETE FROM publicacao_reacoes WHERE publicacao_id=$1 AND usuario_id=$2', [id, req.session.user.id]);
    res.json({ sucesso: true });
  }));

  router.post('/:id/denuncias', member, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    const reason = typeof req.body.motivo === 'string' ? req.body.motivo : '';
    const detail = typeof req.body.detalhe === 'string' ? req.body.detalhe.trim().slice(0, 500) : '';
    if (!Number.isSafeInteger(id) || id < 1 || !REPORT_REASONS.includes(reason)) return res.status(400).json({ erro: 'Selecione um motivo de denúncia válido.' });
    if (reason === 'Outro motivo' && detail.length < 5) return res.status(400).json({ erro: 'Explique brevemente o motivo da denúncia.' });
    const post = await pool.query('SELECT autor_id FROM publicacoes WHERE id=$1', [id]);
    if (!post.rowCount) return res.status(404).json({ erro: 'Publicação não encontrada.' });
    if (String(post.rows[0].autor_id) === String(req.session.user.id)) return res.status(400).json({ erro: 'Você não pode denunciar sua própria publicação.' });
    try {
      await pool.query('INSERT INTO publicacao_denuncias (publicacao_id,denunciante_id,motivo,detalhe) VALUES ($1,$2,$3,$4)', [id, req.session.user.id, reason, detail || null]);
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ erro: 'Você já denunciou esta publicação.' });
      throw error;
    }
    res.status(201).json({ sucesso: true, mensagem: 'Denúncia enviada para análise.' });
  }));

  const moderator = (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ erro: 'Faça login para continuar.' });
    const allowedEmails = String(process.env.PUBLICACOES_ADMIN_EMAILS || '')
      .split(',')
      .map(email => email.trim().toLowerCase())
      .filter(Boolean);
    if (!allowedEmails.includes(String(req.session.user.email || '').toLowerCase())) {
      return res.status(403).json({ erro: 'Esta conta não tem acesso à moderação de publicações.' });
    }
    next();
  };

  router.get('/moderacao/acesso', (req, res) => {
    const allowedEmails = String(process.env.PUBLICACOES_ADMIN_EMAILS || '')
      .split(',')
      .map(email => email.trim().toLowerCase())
      .filter(Boolean);
    const email = String(req.session.user?.email || '').toLowerCase();
    res.json({ autorizado: Boolean(email && allowedEmails.includes(email)) });
  });

  router.get('/denuncias', moderator, asyncRoute(async (req, res) => {
    await schemaReady;
    const status = String(req.query.status || 'todas');
    const validStatuses = ['todas', 'pendente', 'em_analise', 'resolvida', 'descartada'];
    if (!validStatuses.includes(status)) return res.status(400).json({ erro: 'Filtro de situação inválido.' });
    const result = await pool.query(
      'SELECT d.id,d.motivo,d.detalhe,d.status,d.criada_em,p.id AS publicacao_id,p.descricao,p.criada_em AS publicacao_criada_em,denunciante.nome AS denunciante_nome,COALESCE(NULLIF(autor.nome_empresa,\'\'),NULLIF(autor.nome_fantasia,\'\'),autor.nome) AS autor_nome FROM publicacao_denuncias d JOIN publicacoes p ON p.id=d.publicacao_id JOIN usuarios denunciante ON denunciante.id=d.denunciante_id JOIN usuarios autor ON autor.id=p.autor_id WHERE ($1=\'todas\' OR d.status=$1) ORDER BY CASE d.status WHEN \'pendente\' THEN 0 WHEN \'em_analise\' THEN 1 ELSE 2 END,d.criada_em DESC LIMIT 200',
      [status]
    );
    const postIds = [...new Set(result.rows.map(row => row.publicacao_id))];
    const mediaResult = postIds.length
      ? await pool.query('SELECT id,publicacao_id,tipo,mime_type FROM publicacao_midias WHERE publicacao_id=ANY($1::bigint[]) ORDER BY ordem,id', [postIds])
      : { rows: [] };
    const mediaByPost = new Map();
    for (const media of mediaResult.rows) {
      if (!mediaByPost.has(media.publicacao_id)) mediaByPost.set(media.publicacao_id, []);
      mediaByPost.get(media.publicacao_id).push({
        id: media.id,
        tipo: media.tipo,
        mimeType: media.mime_type,
        url: mediaUrl(media.id)
      });
    }
    res.json({
      denuncias: result.rows.map(report => ({
        ...report,
        midias: mediaByPost.get(report.publicacao_id) || []
      }))
    });
  }));

  router.patch('/denuncias/:id', moderator, asyncRoute(async (req, res) => {
    await schemaReady;
    const id = Number(req.params.id);
    const status = String(req.body.status || '');
    if (!Number.isSafeInteger(id) || id < 1 || !['pendente', 'em_analise', 'resolvida', 'descartada'].includes(status)) {
      return res.status(400).json({ erro: 'Informe uma situação válida para a denúncia.' });
    }
    const result = await pool.query(
      'UPDATE publicacao_denuncias SET status=$1 WHERE id=$2 RETURNING id,status',
      [status, id]
    );
    if (!result.rowCount) return res.status(404).json({ erro: 'Denúncia não encontrada.' });
    res.json({ sucesso: true, denuncia: result.rows[0] });
  }));

  return { router, schemaReady };
};

module.exports = { createPublicacoesRouter, ALLOWED_REACTIONS, REPORT_REASONS };
