require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const Usuario = require('./models/Usuario');
const Vaga = require('./models/Vaga');
const Candidatura = require('./models/Candidatura');
const { createPublicacoesRouter } = require('./routes/publicacoes');

const app = express();
const production = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;

if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL no arquivo .env.');
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET deve ter pelo menos 32 caracteres.');

const databaseUrl = production ? new URL(process.env.DATABASE_URL) : null;
if (databaseUrl) databaseUrl.searchParams.set('sslmode', 'verify-full');

const pool = new Pool({
  connectionString: production ? databaseUrl.toString() : process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 10000
});
pool.on('error', error => console.error('Erro no PostgreSQL:', error.message));

app.disable('x-powered-by');
app.set('trust proxy', 1);
const directives = helmet.contentSecurityPolicy.getDefaultDirectives();
directives['script-src'] = ["'self'", 'https://cdnjs.cloudflare.com'];
delete directives['upgrade-insecure-requests'];
app.use(helmet({ contentSecurityPolicy: { directives }, crossOriginEmbedderPolicy: false }));
// Entrega arquivos estáticos antes de abrir sessão no PostgreSQL.
// CSS, JavaScript, imagens e demais arquivos existentes não precisam consultar o banco.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use(express.json({ limit: '72mb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(session({
  store: new pgSession({ pool, tableName: 'sessoes', createTableIfMissing: true }),
  name: 'conecta.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: production, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, '..', 'index.html')));

const limitLogin = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { erro: 'Muitas tentativas. Aguarde alguns minutos.' }
});
const limitCnpj = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 12,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { erro: 'Muitas consultas de CNPJ. Aguarde alguns minutos.' }
});
const limitLocationLookup = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { erro: 'Muitas consultas de localização. Aguarde alguns minutos.' }
});
const limitCompanySignup = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { erro: 'Muitas tentativas de cadastro empresarial. Aguarde alguns minutos.' }
});
const limitPasswordRecovery = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { erro: 'Muitas solicitações de recuperação. Tente novamente mais tarde.' }
});
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

const questionTypes = new Set(['short_text','paragraph','multiple_choice','checkboxes','dropdown','file_upload','linear_scale','rating','multiple_choice_grid','checkbox_grid','date','time']);
const normalizeJobQuestion = (item, index) => {
  if (typeof item === 'string') return { id: 'legacy-' + index, title: clean(item, 180), type: 'short_text', required: true };
  if (!item || typeof item !== 'object') return null;
  const type = questionTypes.has(item.type) ? item.type : 'short_text';
  const list = value => Array.isArray(value) ? value.map(entry => clean(entry, 100)).filter(Boolean).slice(0, 20) : [];
  return {
    id: clean(item.id, 40) || 'question-' + index,
    title: clean(item.title, 180),
    type,
    required: item.required !== false,
    options: list(item.options),
    rows: list(item.rows).slice(0, 10),
    columns: list(item.columns).slice(0, 10),
    scaleMin: Number.isInteger(Number(item.scaleMin)) ? Number(item.scaleMin) : 1,
    scaleMax: Number.isInteger(Number(item.scaleMax)) ? Number(item.scaleMax) : 5,
    scaleMinLabel: clean(item.scaleMinLabel, 40),
    scaleMaxLabel: clean(item.scaleMaxLabel, 40)
  };
};
const isValidDateAnswer = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const normalizeEmail = value => {
  const email = clean(value, 160).toLowerCase();
  return email && !email.includes('@') ? email + '@gmail.com' : email;
};
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const normalizeBrazilPhone = value => {
  let digits = clean(value, 30).replace(/\D/g, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2);
  return digits.length === 10 || digits.length === 11 ? '+55' + digits : '';
};
const validBrazilPhone = value => /^\+55\d{10,11}$/.test(value);
const storageBucket = 'conecta-trabalho-imagens';
const storageConfigured = [
  process.env.AWS_ENDPOINT_URL_S3, process.env.AWS_ACCESS_KEY_ID,
  process.env.AWS_SECRET_ACCESS_KEY, process.env.AWS_REGION
].every(Boolean);
const s3 = storageConfigured ? new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY },
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED'
}) : null;
const imageReference = (userId, field, value) => {
  if (!value || typeof value !== 'string') return null;
  // Todas as imagens passam pela rota protegida, inclusive imagens antigas em data URL.
  const version = crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
  return '/api/imagens/perfil/' + encodeURIComponent(userId) + '/' + (field === 'foto_perfil' ? 'foto' : 'banner') + '?v=' + version;
};
const MAX_COMPANY_IMAGE_BYTES = 5 * 1024 * 1024;
const companyImageFormats = {
  'image/png': { extension: 'png', valid: body => body.length >= 8 && body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  'image/jpeg': { extension: 'jpg', valid: body => body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff },
  'image/webp': { extension: 'webp', valid: body => body.length >= 12 && body.toString('ascii', 0, 4) === 'RIFF' && body.toString('ascii', 8, 12) === 'WEBP' }
};
const imageContentTypeFromKey = key => {
  const extension = String(key || '').split('.').pop().toLowerCase();
  return extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg';
};
const uploadCompanyProfileImage = async (userId, field, dataUrl) => {
  if (!s3) {
    const error = new Error('Configure as credenciais do Neon Object Storage no arquivo .env.');
    error.statusCode = 503;
    throw error;
  }
  const match = typeof dataUrl === 'string'
    ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
    : null;
  if (!match || dataUrl.length > Math.ceil(MAX_COMPANY_IMAGE_BYTES / 3) * 4 + 32) {
    const error = new Error('Use uma imagem PNG, JPG/JPEG ou WEBP de até 5 MB.');
    error.statusCode = 400;
    throw error;
  }
  const contentType = match[1];
  const format = companyImageFormats[contentType];
  const body = Buffer.from(match[2], 'base64');
  if (body.length > MAX_COMPANY_IMAGE_BYTES) {
    const error = new Error('A imagem deve ter no máximo 5 MB.');
    error.statusCode = 400;
    throw error;
  }
  if (!format || !format.valid(body)) {
    const error = new Error('O conteúdo do arquivo não corresponde a uma imagem PNG, JPG/JPEG ou WEBP válida.');
    error.statusCode = 400;
    throw error;
  }
  const key = 'usuarios/' + userId + '/' + field + '-' + crypto.randomUUID() + '.' + format.extension;
  await s3.send(new PutObjectCommand({
    Bucket: storageBucket, Key: key, Body: body,
    ContentType: contentType, CacheControl: 'private, max-age=300'
  }));
  return 's3:' + key;
};
const uploadProfileImage = async (userId, field, dataUrl) => {
  if (!s3) {
    const error = new Error('Configure as credenciais do Neon Object Storage no arquivo .env.');
    error.statusCode = 503;
    throw error;
  }
  if (typeof dataUrl !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > 1400000) {
    const error = new Error('A imagem não pôde ser processada ou ultrapassou o limite permitido.');
    error.statusCode = 400;
    throw error;
  }
  const body = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  if (body.length < 4 || body[0] !== 0xff || body[1] !== 0xd8 || body[2] !== 0xff) {
    const error = new Error('O arquivo enviado não é uma imagem JPEG válida.');
    error.statusCode = 400;
    throw error;
  }
  const key = 'usuarios/' + userId + '/' + field + '-' + crypto.randomUUID() + '.jpg';
  await s3.send(new PutObjectCommand({
    Bucket: storageBucket, Key: key, Body: body,
    ContentType: 'image/jpeg', CacheControl: 'private, max-age=300'
  }));
  return 's3:' + key;
};
const deleteStoredImage = async value => {
  if (!s3 || typeof value !== 'string' || !value.startsWith('s3:')) return;
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: value.slice(3) }));
  } catch (error) {
    console.warn('Não foi possível excluir a imagem antiga do Object Storage:', error.message);
  }
};

const publicUser = user => Usuario.fromDatabase(user).toSessionUser({
  fotoPerfil: imageReference(user.id, 'foto_perfil', user.foto_perfil)
});

const profileSchemaReady = pool.query(`
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS estado VARCHAR(100);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS conta_hibernada_em TIMESTAMPTZ;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS termos_versao_aceita VARCHAR(30);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS termos_aceitos_em TIMESTAMPTZ;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS compartilhar_localizacao BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS videos_com_audio BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS preferencias_atualizadas_em TIMESTAMPTZ;
  -- Preferência de idioma persistida por conta para sincronizar sessões e dispositivos.
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS idioma_interface VARCHAR(10) NOT NULL DEFAULT 'pt-BR';
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS exibir_fotos_perfil BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE cadastros_empresa_pendentes ADD COLUMN IF NOT EXISTS termos_versao_aceita VARCHAR(30);
  ALTER TABLE cadastros_empresa_pendentes ADD COLUMN IF NOT EXISTS termos_aceitos_em TIMESTAMPTZ;
  ALTER TABLE cadastros_empresa_pendentes ADD COLUMN IF NOT EXISTS compartilhar_localizacao BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE cadastros_empresa_pendentes ADD COLUMN IF NOT EXISTS videos_com_audio BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS foto_perfil TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS visibilidade_foto VARCHAR(20) NOT NULL DEFAULT 'todos';
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS perfil_publico BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS banner_perfil TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS titulo_profissional VARCHAR(120);
  CREATE TABLE IF NOT EXISTS fotos_empresa (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    imagem TEXT NOT NULL,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_fotos_empresa_empresa_data
    ON fotos_empresa (empresa_id, criada_em DESC);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS resumo_profissional TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS objetivo_profissional TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS tipo_oportunidade VARCHAR(80);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS modalidade_preferida VARCHAR(40);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS experiencias TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS formacao TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS competencias TEXT;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS curriculo_url VARCHAR(500);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS empresa_site VARCHAR(300);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS empresa_setor VARCHAR(100);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS empresa_porte VARCHAR(50);
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS empresa_descricao_curta VARCHAR(240);
  ALTER TABLE vagas ADD COLUMN IF NOT EXISTS perguntas_candidatura JSONB NOT NULL DEFAULT '[]'::jsonb;
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS nome_candidato VARCHAR(120);
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS email_candidato VARCHAR(160);
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS telefone_candidato VARCHAR(30);
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS curriculo_storage_key TEXT;
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS curriculo_nome VARCHAR(255);
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS curriculo_url TEXT;
  ALTER TABLE candidaturas ADD COLUMN IF NOT EXISTS respostas JSONB NOT NULL DEFAULT '[]'::jsonb;
  CREATE TABLE IF NOT EXISTS vagas_salvas (
    candidato_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    vaga_id BIGINT NOT NULL REFERENCES vagas(id) ON DELETE CASCADE,
    salva_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (candidato_id, vaga_id)
  );
  CREATE INDEX IF NOT EXISTS idx_vagas_salvas_candidato_data
    ON vagas_salvas (candidato_id, salva_em DESC);
  CREATE TABLE IF NOT EXISTS empresas_seguidoras (
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    empresa_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    data_seguimento TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (usuario_id, empresa_id),
    CHECK (usuario_id <> empresa_id)
  );
  CREATE INDEX IF NOT EXISTS idx_empresas_seguidoras_empresa_data ON empresas_seguidoras (empresa_id, data_seguimento DESC);
  CREATE INDEX IF NOT EXISTS idx_empresas_seguidoras_usuario_data ON empresas_seguidoras (usuario_id, data_seguimento DESC);
  CREATE TABLE IF NOT EXISTS notificacoes_empresas (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    empresa_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    vaga_id BIGINT NOT NULL REFERENCES vagas(id) ON DELETE CASCADE,
    tipo VARCHAR(30) NOT NULL DEFAULT 'nova_vaga',
    lida_em TIMESTAMPTZ,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (usuario_id, vaga_id, tipo)
  );
  CREATE INDEX IF NOT EXISTS idx_notificacoes_empresas_usuario_data ON notificacoes_empresas (usuario_id, criada_em DESC);
  CREATE TABLE IF NOT EXISTS formacoes_academicas (
    id BIGSERIAL PRIMARY KEY,
    candidato_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    instituicao VARCHAR(180) NOT NULL,
    curso VARCHAR(180),
    diploma VARCHAR(180),
    area_estudo VARCHAR(180),
    mes_inicio SMALLINT,
    ano_inicio SMALLINT NOT NULL CHECK (ano_inicio BETWEEN 1900 AND 2100),
    mes_fim SMALLINT,
    ano_fim SMALLINT,
    em_andamento BOOLEAN NOT NULL DEFAULT FALSE,
    nota VARCHAR(200),
    atividades VARCHAR(500),
    descricao VARCHAR(1000),
    competencias JSONB NOT NULL DEFAULT '[]'::jsonb,
    midias JSONB NOT NULL DEFAULT '[]'::jsonb,
    notificar_rede BOOLEAN NOT NULL DEFAULT TRUE,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (mes_inicio IS NULL OR mes_inicio BETWEEN 1 AND 12),
    CHECK (mes_fim IS NULL OR mes_fim BETWEEN 1 AND 12),
    CHECK (ano_fim IS NULL OR ano_fim >= ano_inicio)
  );
  ALTER TABLE formacoes_academicas ALTER COLUMN curso DROP NOT NULL;
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS diploma VARCHAR(180);
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS area_estudo VARCHAR(180);
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS mes_inicio SMALLINT;
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS mes_fim SMALLINT;
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS nota VARCHAR(200);
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS atividades VARCHAR(500);
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS descricao VARCHAR(1000);
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS competencias JSONB NOT NULL DEFAULT '[]'::jsonb;
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS midias JSONB NOT NULL DEFAULT '[]'::jsonb;
  ALTER TABLE formacoes_academicas ADD COLUMN IF NOT EXISTS notificar_rede BOOLEAN NOT NULL DEFAULT TRUE;
  CREATE INDEX IF NOT EXISTS idx_formacoes_academicas_candidato
    ON formacoes_academicas (candidato_id, ano_inicio DESC, criada_em DESC);
  CREATE TABLE IF NOT EXISTS empresa_onboarding (
    empresa_id BIGINT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    apresentacao_vaga_vista_em TIMESTAMPTZ
  );
  CREATE TABLE IF NOT EXISTS pesquisas_populares (
    termo_normalizado TEXT PRIMARY KEY,
    termo_exibicao VARCHAR(100) NOT NULL,
    total_pesquisas BIGINT NOT NULL DEFAULT 0 CHECK (total_pesquisas >= 0),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`);

const securitySchemaReady = profileSchemaReady.then(() => pool.query(`
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS autenticacao_2fa_ativa BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS autenticacao_2fa_segredo TEXT;
  CREATE TABLE IF NOT EXISTS sessoes_dispositivos (
    session_id TEXT PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    user_agent TEXT,
    ip_address TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ultimo_acesso_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS dispositivos_confiaveis (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    user_agent TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ultimo_acesso_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expira_em TIMESTAMPTZ NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_dispositivos_confiaveis_usuario
    ON dispositivos_confiaveis(usuario_id, ultimo_acesso_em DESC);

  CREATE INDEX IF NOT EXISTS idx_sessoes_dispositivos_usuario
    ON sessoes_dispositivos(usuario_id, ultimo_acesso_em DESC);
  CREATE TABLE IF NOT EXISTS eventos_seguranca (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo VARCHAR(60) NOT NULL,
    detalhes JSONB NOT NULL DEFAULT '{}'::jsonb,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_eventos_seguranca_usuario_data
    ON eventos_seguranca(usuario_id, criado_em DESC);
  CREATE TABLE IF NOT EXISTS recuperacao_senhas (
    usuario_id BIGINT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    codigo_hash TEXT,
    expira_em TIMESTAMPTZ NOT NULL,
    tentativas INTEGER NOT NULL DEFAULT 0,
    token_hash TEXT,
    token_expira_em TIMESTAMPTZ,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`));
const securityKey = crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest();
const encryptSecuritySecret = value => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', securityKey, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
};
const decryptSecuritySecret = value => {
  const [iv, tag, encrypted] = String(value || '').split('.');
  if (!iv || !tag || !encrypted) throw new Error('Segredo de autenticação inválido.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', securityKey, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'base64url')), decipher.final()]).toString('utf8');
};
const base32Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32Encode = buffer => {
  let bits = 0, value = 0, output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { output += base32Alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits) output += base32Alphabet[(value << (5 - bits)) & 31];
  return output;
};
const base32Decode = value => {
  let bits = 0, buffer = 0;
  const output = [];
  for (const char of String(value).replace(/=+$/,'').toUpperCase()) {
    const index = base32Alphabet.indexOf(char);
    if (index < 0) throw new Error('Segredo TOTP inválido.');
    buffer = (buffer << 5) | index; bits += 5;
    if (bits >= 8) { output.push((buffer >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(output);
};
const createTotpSecret = () => base32Encode(crypto.randomBytes(20));
const createTotpCode = (secret, timestamp = Date.now()) => {
  const counter = Math.floor(timestamp / 30000);
  const data = Buffer.alloc(8); data.writeBigUInt64BE(BigInt(counter));
  const digest = crypto.createHmac('sha1', base32Decode(secret)).update(data).digest();
  const offset = digest[digest.length - 1] & 15;
  const number = (digest.readUInt32BE(offset) & 0x7fffffff) % 1000000;
  return String(number).padStart(6, '0');
};
const verifyTotpCode = (secret, supplied) => {
  const code = String(supplied || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) return false;
  const now = Date.now();
  return [-1,0,1].some(step => {
    const expected = createTotpCode(secret, now + step * 30000);
    const a = Buffer.from(expected), b = Buffer.from(code);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
};
const recordSecurityEvent = (userId, type, details = {}) =>
  pool.query('INSERT INTO eventos_seguranca(usuario_id,tipo,detalhes) VALUES($1,$2,$3::jsonb)', [userId, type, JSON.stringify(details)]).catch(error => console.warn('Falha ao registrar evento de segurança:', error.message));
const TRUSTED_DEVICE_COOKIE = 'conecta.device';
const TRUSTED_DEVICE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const hashTrustedDeviceToken = token => crypto.createHash('sha256').update(String(token)).digest('hex');
const readTrustedDeviceCookie = req => {
  const entry = String(req.headers.cookie || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(TRUSTED_DEVICE_COOKIE + '='));
  if (!entry) return '';
  try { return decodeURIComponent(entry.slice(TRUSTED_DEVICE_COOKIE.length + 1)); } catch (_) { return ''; }
};
const setTrustedDeviceCookie = (res, token) => res.cookie(TRUSTED_DEVICE_COOKIE, token, {
  httpOnly: true, secure: production, sameSite: 'lax', path: '/', maxAge: TRUSTED_DEVICE_MAX_AGE
});
const clearTrustedDeviceCookie = res => res.clearCookie(TRUSTED_DEVICE_COOKIE, {
  httpOnly: true, secure: production, sameSite: 'lax', path: '/'
});
const findTrustedDevice = async (req, userId) => {
  const token = readTrustedDeviceCookie(req);
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) return false;
  const found = await pool.query(
    'SELECT id FROM dispositivos_confiaveis WHERE usuario_id=$1 AND token_hash=$2 AND expira_em>NOW()',
    [userId, hashTrustedDeviceToken(token)]
  );
  if (!found.rowCount) return false;
  await pool.query(
    "UPDATE dispositivos_confiaveis SET ultimo_acesso_em=NOW(),expira_em=NOW()+INTERVAL '30 days' WHERE id=$1",
    [found.rows[0].id]
  );
  return true;
};
const issueTrustedDevice = async (res, userId, req) => {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    "INSERT INTO dispositivos_confiaveis(usuario_id,token_hash,user_agent,expira_em) VALUES($1,$2,$3,NOW()+INTERVAL '30 days')",
    [userId, hashTrustedDeviceToken(token), clean(req.get('user-agent'), 500)]
  );
  setTrustedDeviceCookie(res, token);
};

const recordSecuritySession = async (req, userId) => {
  try {
    await securitySchemaReady;
    await pool.query(
      `INSERT INTO sessoes_dispositivos(session_id,usuario_id,user_agent,ip_address)
       VALUES($1,$2,$3,$4)
       ON CONFLICT(session_id) DO UPDATE SET ultimo_acesso_em=NOW(),user_agent=EXCLUDED.user_agent,ip_address=EXCLUDED.ip_address`,
      [req.sessionID, userId, clean(req.get('user-agent'), 500), clean(req.ip, 100)]
    );
  } catch (error) {
    console.warn('Não foi possível registrar o dispositivo da sessão:', error.message);
  }
};
const registerLoginDevice = async (req, userId) => {
  try {
    await securitySchemaReady;
    const agent = clean(req.get('user-agent'), 500);
    const known = await pool.query(
      `SELECT COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE d.user_agent=$2)::int AS same_device
       FROM sessoes_dispositivos d JOIN sessoes s ON s.sid=d.session_id
       WHERE d.usuario_id=$1 AND s.expire>NOW()`,
      [userId, agent]
    );
    const novoDispositivo = known.rows[0].total > 0 && known.rows[0].same_device === 0;
    if (novoDispositivo) await recordSecurityEvent(userId, 'novo_dispositivo', { dispositivo: securityDeviceName(agent) });
    await recordSecuritySession(req, userId);
    return novoDispositivo;
  } catch (error) {
    console.warn('Não foi possível registrar o alerta de novo dispositivo:', error.message);
    await recordSecuritySession(req, userId);
    return false;
  }
};
const securityDeviceName = agent => {
  const value = String(agent || '');
  const modelMatch = value.match(/Android[^;)]*;\s*([^;)]+)|\b(SM-[A-Z0-9]+)\b|\b(moto\s+[a-z0-9() +.-]+?)(?:\s+Build|\s+\))/i);
  const model = (modelMatch?.[1] || modelMatch?.[2] || modelMatch?.[3] || '').trim();
  if (/iPhone/i.test(value)) return 'Apple iPhone · Celular';
  if (/iPad/i.test(value)) return 'Apple iPad · Tablet (modelo não informado)';
  if (/Android/i.test(value)) {
    if (/^SM-X/i.test(model)) {
      const code = model.match(/SM-X(\d{3,4})/i)?.[1] || '';
      const samsungTablets = {
        110:'Galaxy Tab A9',115:'Galaxy Tab A9 LTE',210:'Galaxy Tab A9+',216:'Galaxy Tab A9+ 5G',
        510:'Galaxy Tab S9 FE',516:'Galaxy Tab S9 FE 5G',610:'Galaxy Tab S9 FE+',616:'Galaxy Tab S9 FE+ 5G',
        710:'Galaxy Tab S9',716:'Galaxy Tab S9 5G',810:'Galaxy Tab S9+',816:'Galaxy Tab S9+ 5G',
        910:'Galaxy Tab S9 Ultra',916:'Galaxy Tab S9 Ultra 5G',
        520:'Galaxy Tab S10 FE',526:'Galaxy Tab S10 FE 5G',620:'Galaxy Tab S10 FE+',626:'Galaxy Tab S10 FE+ 5G',
        820:'Galaxy Tab S10+',826:'Galaxy Tab S10+ 5G',920:'Galaxy Tab S10 Ultra',926:'Galaxy Tab S10 Ultra 5G',
        730:'Galaxy Tab S11',736:'Galaxy Tab S11 5G',930:'Galaxy Tab S11 Ultra',936:'Galaxy Tab S11 Ultra 5G'
      };
      return 'Samsung ' + (samsungTablets[code] || 'Galaxy Tab (' + model + ')') + ' · Tablet';
    }
    if (/^SM-/i.test(model)) {
      const code = model.match(/SM-[A-Z](\d{3,4})/i)?.[1] || '';
      const samsungModels = { A155:'Galaxy A15', A156:'Galaxy A15 5G', A145:'Galaxy A14', A146:'Galaxy A14 5G', A055:'Galaxy A05', A057:'Galaxy A05s', A165:'Galaxy A16', A166:'Galaxy A16 5G', A256:'Galaxy A25 5G', A346:'Galaxy A34 5G', A356:'Galaxy A35 5G', A546:'Galaxy A54 5G', A556:'Galaxy A55 5G', S911:'Galaxy S23', S921:'Galaxy S24', S931:'Galaxy S25' };
      return 'Samsung ' + (samsungModels[code] || 'Galaxy (' + model + ')') + ' · Celular';
    }
    if (/moto/i.test(model)) return 'Motorola ' + model.replace(/^moto\s*/i, 'Moto ').replace(/\s+Build.*$/i, '').trim() + ' · Celular';
    if (model && !/^Linux$/i.test(model)) return model + ' · Android';
    return 'Android · Celular';
  }
  if (/Windows|Macintosh|Mac OS|X11|Linux/i.test(value)) return 'Notebook · modelo não informado';
  return 'Dispositivo · modelo não informado';
};

const auth = (req, res, next) => {
  if (!req.session.user) return res.status(401).json({ erro: 'Faça login para continuar.' });
  profileSchemaReady.then(() => pool.query('SELECT conta_hibernada_em FROM usuarios WHERE id=$1', [req.session.user.id])).then(result => {
    if (!result.rowCount || result.rows[0].conta_hibernada_em) return res.status(403).json({ codigo: 'CONTA_HIBERNADA', erro: 'Esta conta está em hibernação. Entre novamente para reativá-la.' });
    // O rastreamento de dispositivos é complementar: uma falha na migração de segurança
    // não pode bloquear as demais rotas autenticadas da plataforma.
    securitySchemaReady.then(async () => {
      const tracked = await pool.query(
        `INSERT INTO sessoes_dispositivos(session_id,usuario_id,user_agent,ip_address)
         VALUES($1,$2,$3,$4) ON CONFLICT(session_id) DO NOTHING RETURNING session_id`,
        [req.sessionID, req.session.user.id, clean(req.get('user-agent'),500), clean(req.ip,100)]
      );
      await pool.query(
        `UPDATE sessoes_dispositivos SET ultimo_acesso_em=NOW()
         WHERE session_id=$1 AND usuario_id=$2 AND ultimo_acesso_em < NOW() - INTERVAL '2 minutes'`,
        [req.sessionID, req.session.user.id]
      );
      if (tracked.rowCount) {
        const active = await pool.query(
          `SELECT COUNT(*)::int AS total FROM sessoes_dispositivos d
           JOIN sessoes s ON s.sid=d.session_id
           WHERE d.usuario_id=$1 AND s.expire>NOW()`,
          [req.session.user.id]
        );
        if (active.rows[0].total > 1) await recordSecurityEvent(req.session.user.id,'novo_dispositivo',{dispositivo:securityDeviceName(req.get('user-agent'))});
      }
    }).catch(error => console.warn('Rastreamento de sessão indisponível:', error.message));
    next();
  }).catch(next);
};
const CURRENT_TERMS_VERSION = '2026-12-03';
const validateSignupConsents = body => {
  if (body.termosAceitos !== true) return 'É necessário aceitar os Termos de Uso e a Política de Privacidade para criar sua conta.';
  if (body.termosVersao !== CURRENT_TERMS_VERSION) return 'Os termos foram atualizados. Recarregue a página e revise a versão atual.';
  return null;
};

app.get('/api/preferencias', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    `SELECT compartilhar_localizacao, videos_com_audio, idioma_interface, exibir_fotos_perfil, termos_versao_aceita, termos_aceitos_em
     FROM usuarios WHERE id=$1`, [req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Conta não encontrada.' });
  const row = result.rows[0];
  res.json({ preferencias: {
    compartilharLocalizacao: row.compartilhar_localizacao === true,
    videosComAudio: row.videos_com_audio === true,
    idioma: row.idioma_interface || 'pt-BR',
    exibirFotosPerfil: row.exibir_fotos_perfil !== false,
    termosVersao: row.termos_versao_aceita || null,
    termosAceitosEm: row.termos_aceitos_em || null
  }});
}));

app.put('/api/preferencias', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const hasLocation = typeof req.body.compartilharLocalizacao === 'boolean';
  const hasVideoAudio = typeof req.body.videosComAudio === 'boolean';
  const hasLanguage = ['pt-BR', 'en', 'es'].includes(req.body.idioma);
  const hasProfilePhotos = typeof req.body.exibirFotosPerfil === 'boolean';
  if (!hasLocation && !hasVideoAudio && !hasLanguage && !hasProfilePhotos) {
    return res.status(400).json({ erro: 'Informe ao menos uma preferência usando um valor válido.' });
  }
  const result = await pool.query(
    `UPDATE usuarios SET
      compartilhar_localizacao=COALESCE($1, compartilhar_localizacao),
      videos_com_audio=COALESCE($2, videos_com_audio),
      idioma_interface=COALESCE($3, idioma_interface),
      exibir_fotos_perfil=COALESCE($4, exibir_fotos_perfil),
      preferencias_atualizadas_em=NOW()
     WHERE id=$5
     RETURNING compartilhar_localizacao, videos_com_audio, idioma_interface, exibir_fotos_perfil`,
    [hasLocation ? req.body.compartilharLocalizacao : null,
     hasVideoAudio ? req.body.videosComAudio : null,
     hasLanguage ? req.body.idioma : null,
     hasProfilePhotos ? req.body.exibirFotosPerfil : null,
     req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Conta não encontrada.' });
  res.json({ sucesso: true, preferencias: {
    compartilharLocalizacao: result.rows[0].compartilhar_localizacao,
    videosComAudio: result.rows[0].videos_com_audio,
    idioma: result.rows[0].idioma_interface || 'pt-BR',
    exibirFotosPerfil: result.rows[0].exibir_fotos_perfil !== false
  }});
}));

app.get('/api/localizacao/identificar', limitLocationLookup, asyncRoute(async (req, res) => {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return res.status(400).json({ erro: 'Coordenadas de localização inválidas.' });
  }

  // Usa dois provedores independentes: uma falha ou limite de um serviço
  // não impede o preenchimento automático da cidade.
  const providers = [
    {
      name: 'BigDataCloud',
      url: 'https://api.bigdatacloud.net/data/reverse-geocode-client?' + new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        localityLanguage: 'pt'
      }),
      parse: place => ({
        city: place.city || place.locality ||
          place.localityInfo?.administrative?.find(item => item.adminLevel === 8)?.name,
        state: place.principalSubdivision,
        uf: place.principalSubdivisionCode
      })
    },
    {
      name: 'Photon',
      url: 'https://photon.komoot.io/reverse?' + new URLSearchParams({
        lat: String(latitude),
        lon: String(longitude),
        lang: 'pt'
      }),
      parse: data => {
        const place = data.features?.[0]?.properties || {};
        return {
          city: place.city || place.town || place.village || place.municipality || place.locality,
          state: place.state,
          uf: place.statecode || place.state_code
        };
      }
    }
  ];

  for (const provider of providers) {
    try {
      const response = await fetch(provider.url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) {
        // Registra apenas um trecho limitado da resposta do provedor para diagnóstico.
        // Coordenadas são removidas antes de qualquer informação chegar aos logs.
        const responseText = await response.text().catch(() => '');
        const diagnostic = responseText
          .replaceAll(String(latitude), '[coordenada]')
          .replaceAll(String(longitude), '[coordenada]')
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/[^\x20-\x7EÀ-ÿ]/g, '')
          .slice(0, 240);
        console.warn(
          'Provedor de localização indisponível:',
          provider.name,
          'HTTP',
          response.status,
          'Detalhe:',
          diagnostic || '(resposta vazia)'
        );
        continue;
      }

      const data = await response.json();
      const place = provider.parse(data);
      const city = clean(place.city, 100);
      if (!city) {
        console.warn('Provedor de localização não retornou cidade:', provider.name);
        continue;
      }

      const state = clean(place.state, 100);
      const uf = clean(String(place.uf || '').split('-').pop(), 2).toUpperCase();
      res.set('Cache-Control', 'no-store');
      return res.json({ cidade: city, estado: state, uf: /^[A-Z]{2}$/.test(uf) ? uf : '' });
    } catch (error) {
      // Não registra coordenadas nem dados pessoais nos logs.
      console.warn(
        'Falha no provedor de localização:',
        provider.name,
        error.name || 'erro',
        'Detalhe:',
        String(error.message || '').slice(0, 180),
        'Código:',
        error.cause?.code || '(sem código)'
      );
    }
  }

  return res.status(503).json({
    erro: 'Não foi possível identificar a cidade automaticamente neste momento. Preencha a cidade manualmente ou tente novamente.'
  });
}));

app.put('/api/localizacao', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const permission = await pool.query('SELECT compartilhar_localizacao FROM usuarios WHERE id=$1', [req.session.user.id]);
  if (!permission.rowCount) return res.status(404).json({ erro: 'Conta não encontrada.' });
  if (permission.rows[0].compartilhar_localizacao !== true) {
    return res.status(403).json({ erro: 'Ative a autorização de localização nas configurações da sua conta antes de salvar sua localização.' });
  }
  const cidade = clean(req.body.cidade, 100);
  const estado = clean(req.body.estado, 100);
  if (cidade.length < 2 || estado.length < 2) {
    return res.status(400).json({ erro: 'Não foi possível identificar a cidade e o estado.' });
  }
  const result = await pool.query(
    'UPDATE usuarios SET cidade=$1, estado=$2 WHERE id=$3 RETURNING cidade, estado',
    [cidade, estado, req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Conta não encontrada.' });
  req.session.user.cidade = result.rows[0].cidade;
  req.session.user.estado = result.rows[0].estado;
  res.json({ sucesso: true, localizacao: result.rows[0] });
}));
const role = type => (req, res, next) => {
  if (!req.session.user) return res.status(401).json({ erro: 'Faça login para continuar.' });
  if (req.session.user.tipo !== type) return res.status(403).json({ erro: 'Você não tem permissão para esta ação.' });
  if (type === 'empresa' && !req.session.user.emailVerificado) {
    return res.status(403).json({ erro: 'Esta conta empresarial precisa confirmar o e-mail e validar o CNPJ.' });
  }
  auth(req, res, next);
};

const publicacoesRoutes = createPublicacoesRouter({ pool, s3, storageBucket, auth, imageReference, profileSchemaReady });
app.use('/api/publicacoes', publicacoesRoutes.router);

const normalizeCnpj = value => clean(value, 30).replace(/[^0-9a-z]/gi, '').toUpperCase();
const validCnpj = value => {
  const cnpj = normalizeCnpj(value);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj)) return false;
  const digit = (base, weights) => {
    const sum = [...base].reduce((total, char, index) => total + (char.charCodeAt(0) - 48) * weights[index], 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  const first = digit(cnpj.slice(0, 12), [5,4,3,2,9,8,7,6,5,4,3,2]);
  const second = digit(cnpj.slice(0, 12) + first, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return cnpj.slice(12) === String(first) + String(second);
};
const lookupCnpj = async cnpj => {
  const response = await fetch('https://brasilapi.com.br/api/cnpj/v1/' + encodeURIComponent(cnpj), {
    signal: AbortSignal.timeout(6000)
  });
  if (response.status === 404) {
    const error = new Error('CNPJ não encontrado. Confira o número informado.');
    error.statusCode = 404;
    throw error;
  }
  if (!response.ok) {
    const error = new Error('Não foi possível consultar o CNPJ agora. Tente novamente em instantes.');
    error.statusCode = 503;
    throw error;
  }
  const data = await response.json();
  if (Number(data.situacao_cadastral) !== 2) {
    const error = new Error('Este CNPJ não está com situação ATIVA na Receita Federal.');
    error.statusCode = 422;
    throw error;
  }
  return data;
};
const sendEmailViaResend = async ({ to, subject, text, html }) => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    const error = new Error('Configure RESEND_API_KEY e RESEND_FROM_EMAIL no ambiente do servidor.');
    error.statusCode = 503;
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(15000)
  });

  const responseText = await response.text();
  let result = {};
  try { result = responseText ? JSON.parse(responseText) : {}; } catch (_) {}
  if (!response.ok) {
    const detail = clean(result.message || result.name || responseText, 300);
    const error = new Error('Resend recusou o envio (HTTP ' + response.status + ')' + (detail ? ': ' + detail : '.'));
    error.statusCode = response.status >= 500 ? 503 : 502;
    throw error;
  }
  if (!result.id) {
    const error = new Error('Resend não confirmou o recebimento do e-mail.');
    error.statusCode = 503;
    throw error;
  }
  return result;
};

const sendCompanyVerificationEmail = async (email, code, companyName) => {
  const safeCompanyName = String(companyName)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const text = [
    'ConectaTrabalho',
    '',
    'CONFIRME SEU E-MAIL',
    '',
    'Olá!',
    'Use o código abaixo para concluir o cadastro da empresa ' + companyName + ':',
    '',
    code,
    '',
    'Este código expira em 10 minutos.',
    '',
    'Se você não solicitou este cadastro, ignore esta mensagem.',
    '',
    'ConectaTrabalho - Conectando talentos a oportunidades.'
  ].join('\n');

  const html = [
    '<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Confirme seu e-mail</title></head>',
    '<body style="margin:0;padding:0;background-color:#f3f5f8;font-family:Arial,Helvetica,sans-serif;color:#263445;">',
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Seu código de confirmação do ConectaTrabalho.</div>',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f5f8;padding:32px 12px;"><tr><td align="center">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e4e8ee;border-radius:12px;overflow:hidden;">',
    '<tr><td align="center" style="padding:22px 28px 20px;border-bottom:1px solid #e9edf2;background-color:#ffffff;"><table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0"><tr>',
    '<td align="center" style="font-family:Arial,Helvetica,sans-serif;font-size:25px;font-weight:700;letter-spacing:-1px;line-height:1.2;white-space:nowrap;"><span style="color:#142b49;">Conecta</span><span style="color:#e96f35;">Trabalho</span></td>',
    '</tr></table></td></tr>',
    '<tr><td style="padding:34px 28px 12px;"><p style="margin:0 0 10px;color:#e96f35;font-size:12px;font-weight:700;letter-spacing:1.2px;">CONFIRMAÇÃO DE CADASTRO</p>',
    '<h1 style="margin:0 0 18px;color:#142b49;font-size:25px;line-height:1.25;">Confirme seu e-mail</h1>',
    '<p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Olá!</p>',
    '<p style="margin:0;font-size:15px;line-height:1.7;">Use o código abaixo para concluir o cadastro da empresa <strong>' + safeCompanyName + '</strong>.</p></td></tr>',
    '<tr><td align="center" style="padding:22px 28px 18px;"><table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:340px;background-color:#f4f6f9;border:1px solid #e1e6ed;border-radius:10px;"><tr>',
    '<td align="center" style="padding:20px 12px;"><p style="margin:0 0 8px;color:#667386;font-size:12px;font-weight:700;letter-spacing:1px;">SEU CÓDIGO DE CONFIRMAÇÃO</p>',
    '<p style="margin:0;color:#142b49;font-family:Arial,Helvetica,sans-serif;font-size:34px;font-weight:700;letter-spacing:8px;">' + code + '</p></td></tr></table></td></tr>',
    '<tr><td style="padding:4px 28px 30px;"><p style="margin:0 0 12px;color:#263445;font-size:14px;line-height:1.7;"><strong>Importante:</strong> este código expira em 10 minutos.</p>',
    '<p style="margin:0;color:#667386;font-size:13px;line-height:1.7;">Se você não solicitou este cadastro, ignore esta mensagem. Nenhuma ação é necessária.</p></td></tr>',
    '<tr><td style="border-top:1px solid #e9edf2;padding:18px 28px;background-color:#fafbfd;"><p style="margin:0;color:#7a8797;font-size:12px;line-height:1.6;">Esta é uma mensagem automática do ConectaTrabalho. Por favor, não responda a este e-mail.</p>',
    '<p style="margin:7px 0 0;color:#7a8797;font-size:12px;">Conectando talentos a oportunidades.</p></td></tr>',
    '</table></td></tr></table></body></html>'
  ].join('');

  await sendEmailViaResend({
    to: email,
    subject: 'Confirme seu e-mail | ConectaTrabalho',
    text,
    html
  });
};

const hashVerificationCode = code => crypto.createHash('sha256')
  .update(code + ':' + process.env.SESSION_SECRET).digest('hex');

const sendPasswordRecoveryEmail = async (email, code) => {
  const text = [
    'ConectaTrabalho',
    '',
    'RECUPERAÇÃO DE CONTA',
    '',
    'Olá!',
    'Recebemos uma solicitação para recuperar a senha da sua conta no ConectaTrabalho.',
    'Utilize o código abaixo para confirmar sua identidade:',
    '',
    code,
    '',
    'Este código expira em 10 minutos e só pode ser usado uma vez.',
    '',
    'Se você não solicitou a recuperação, ignore esta mensagem. Nenhuma ação é necessária.',
    '',
    'ConectaTrabalho - Conectando talentos a oportunidades.'
  ].join('\\n');

  const html = [
    '<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Recupere sua senha</title></head>',
    '<body style="margin:0;padding:0;background-color:#f3f5f8;font-family:Arial,Helvetica,sans-serif;color:#263445;">',
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Seu código para recuperar a senha do ConectaTrabalho.</div>',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f5f8;padding:32px 12px;"><tr><td align="center">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e4e8ee;border-radius:12px;overflow:hidden;">',
    '<tr><td align="center" style="padding:22px 28px 20px;border-bottom:1px solid #e9edf2;background-color:#ffffff;"><table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0"><tr>',
    '<td align="center" style="font-family:Arial,Helvetica,sans-serif;font-size:25px;font-weight:700;letter-spacing:-1px;line-height:1.2;white-space:nowrap;"><span style="color:#142b49;">Conecta</span><span style="color:#e96f35;">Trabalho</span></td>',
    '</tr></table></td></tr>',
    '<tr><td style="padding:34px 28px 12px;"><p style="margin:0 0 10px;color:#e96f35;font-size:12px;font-weight:700;letter-spacing:1.2px;">RECUPERAÇÃO DE CONTA</p>',
    '<h1 style="margin:0 0 18px;color:#142b49;font-size:25px;line-height:1.25;">Recupere sua senha</h1>',
    '<p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Olá!</p>',
    '<p style="margin:0;font-size:15px;line-height:1.7;">Recebemos uma solicitação para recuperar a senha da sua conta no ConectaTrabalho. Utilize o código abaixo para confirmar sua identidade.</p></td></tr>',
    '<tr><td align="center" style="padding:22px 28px 18px;"><table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:340px;background-color:#f4f6f9;border:1px solid #e1e6ed;border-radius:10px;"><tr>',
    '<td align="center" style="padding:20px 12px;"><p style="margin:0 0 8px;color:#667386;font-size:12px;font-weight:700;letter-spacing:1px;">SEU CÓDIGO DE RECUPERAÇÃO</p>',
    '<p style="margin:0;color:#142b49;font-family:Arial,Helvetica,sans-serif;font-size:34px;font-weight:700;letter-spacing:8px;">' + code + '</p></td></tr></table></td></tr>',
    '<tr><td style="padding:4px 28px 30px;"><p style="margin:0 0 12px;color:#263445;font-size:14px;line-height:1.7;"><strong>Importante:</strong> este código expira em 10 minutos e só pode ser usado uma vez.</p>',
    '<p style="margin:0;color:#667386;font-size:13px;line-height:1.7;">Se você não solicitou a recuperação, ignore esta mensagem. Nenhuma ação é necessária.</p></td></tr>',
    '<tr><td style="border-top:1px solid #e9edf2;padding:18px 28px;background-color:#fafbfd;"><p style="margin:0;color:#7a8797;font-size:12px;line-height:1.6;">Esta é uma mensagem automática do ConectaTrabalho. Por favor, não responda a este e-mail.</p>',
    '<p style="margin:7px 0 0;color:#7a8797;font-size:12px;">Conectando talentos a oportunidades.</p></td></tr>',
    '</table></td></tr></table></body></html>'
  ].join('');

  await sendEmailViaResend({
    to: email,
    subject: 'Código para recuperar sua conta | ConectaTrabalho',
    text,
    html
  });
};

app.get('/api/config', (_req, res) => {
  res.json({});
});

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ sucesso: true, banco: 'conectado' });
}));

app.get('/api/empresa/consultar-cnpj/:cnpj', limitCnpj, asyncRoute(async (req, res) => {
  const cnpj = normalizeCnpj(req.params.cnpj);
  if (!validCnpj(cnpj)) return res.status(400).json({ erro: 'Informe um CNPJ válido.' });
  try {
    const data = await lookupCnpj(cnpj);
    res.json({
      cnpj,
      razaoSocial: clean(data.razao_social, 160),
      nomeFantasia: clean(data.nome_fantasia, 160),
      municipio: clean(data.municipio, 100),
      uf: clean(data.uf, 2),
      cep: clean(data.cep, 12),
      logradouro: clean(data.logradouro, 160),
      numero: clean(data.numero, 30),
      bairro: clean(data.bairro, 100),
      situacao: 'ATIVA'
    });
  } catch (error) {
    res.status(error.statusCode || 503).json({ erro: error.message || 'Falha ao consultar o CNPJ.' });
  }
}));

app.post('/api/cadastro/empresa/solicitar-codigo', limitCompanySignup, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const nome = clean(req.body.nome, 120);
  const email = normalizeEmail(req.body.email);
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  const telefone = normalizeBrazilPhone(req.body.telefone);
  let cnpj = normalizeCnpj(req.body.cnpj);
  const consentError = validateSignupConsents(req.body);
  if (consentError) return res.status(400).json({ erro: consentError });
  if (nome.length < 3) return res.status(400).json({ erro: 'Informe o nome completo do responsável.' });
  if (!validEmail(email)) return res.status(400).json({ erro: 'Informe um e-mail válido.' });
  if (senha.length < 8 || senha.length > 72) return res.status(400).json({ erro: 'A senha deve ter entre 8 e 72 caracteres.' });
  if (!validBrazilPhone(telefone)) return res.status(400).json({ erro: 'Informe um telefone válido com DDD e código do Brasil (+55).' });
  if (!validCnpj(cnpj)) return res.status(400).json({ erro: 'Informe um CNPJ válido.' });
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    return res.status(503).json({ erro: 'A confirmação por e-mail ainda não está configurada no servidor.' });
  }

  const existing = await pool.query('SELECT id FROM usuarios WHERE email=$1 OR cnpj=$2', [email, cnpj]);
  if (existing.rowCount) return res.status(409).json({ erro: 'Este e-mail ou CNPJ já está cadastrado.' });

  const pendingExisting = await pool.query(
    'SELECT email,cnpj FROM cadastros_empresa_pendentes WHERE email=$1 OR cnpj=$2', [email, cnpj]
  );
  if (pendingExisting.rows.some(row => row.email !== email)) {
    return res.status(409).json({ erro: 'Já existe uma confirmação em andamento para este CNPJ.' });
  }

  let company;
  try { company = await lookupCnpj(cnpj); }
  catch (error) { return res.status(error.statusCode || 503).json({ erro: error.message }); }

  const razaoSocial = clean(req.body.razaoSocial, 160) || clean(company.razao_social, 160);
  if (!razaoSocial) return res.status(503).json({ erro: 'A consulta não retornou a razão social da empresa. Tente novamente.' });
  const nomeFantasia = clean(req.body.nomeFantasia, 160) || clean(company.nome_fantasia, 160) || razaoSocial;
  const cidade = [clean(company.municipio, 90), clean(company.uf, 2)].filter(Boolean).join(' - ') || 'Não informado';
  const senhaHash = await bcrypt.hash(senha, 12);
  const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const codigoHash = hashVerificationCode(codigo);
  const nomeEmpresa = nomeFantasia || razaoSocial;

  await pool.query('DELETE FROM cadastros_empresa_pendentes WHERE email=$1', [email]);
  await pool.query(
    `INSERT INTO cadastros_empresa_pendentes
      (nome,email,senha_hash,telefone,cidade,cnpj,razao_social,nome_fantasia,codigo_hash,expira_em,tentativas,
       termos_versao_aceita,termos_aceitos_em,compartilhar_localizacao,videos_com_audio)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW() + INTERVAL '10 minutes',0,$10,NOW(),$11,$12)`,
    [nome,email,senhaHash,telefone,cidade,cnpj,razaoSocial,nomeFantasia,codigoHash,CURRENT_TERMS_VERSION,
     req.body.compartilharLocalizacao === true,req.body.videosComAudio === true]
  );
  try {
    await sendCompanyVerificationEmail(email, codigo, nomeEmpresa);
  } catch (error) {
    await pool.query('DELETE FROM cadastros_empresa_pendentes WHERE email=$1', [email]);
    return res.status(error.statusCode || 502).json({ erro: error.message });
  }
  res.status(200).json({ sucesso: true, mensagem: 'Enviamos um código de confirmação para seu e-mail.' });
}));

app.post('/api/cadastro/empresa/confirmar-codigo', limitCompanySignup, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const email = normalizeEmail(req.body.email);
  const codigo = clean(req.body.codigo, 6);
  if (!validEmail(email) || !/^\d{6}$/.test(codigo)) {
    return res.status(400).json({ erro: 'Informe o e-mail e o código de 6 dígitos.' });
  }

  const client = await pool.connect();
  let user;
  try {
    await client.query('BEGIN');
    const pending = await client.query('SELECT * FROM cadastros_empresa_pendentes WHERE email=$1 FOR UPDATE', [email]);
    if (!pending.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ erro: 'Código não encontrado. Solicite um novo código.' });
    }
    const registration = pending.rows[0];
    if (new Date(registration.expira_em).getTime() <= Date.now()) {
      await client.query('DELETE FROM cadastros_empresa_pendentes WHERE email=$1', [email]);
      await client.query('COMMIT');
      return res.status(400).json({ erro: 'O código expirou. Faça o cadastro novamente.' });
    }
    if (registration.tentativas >= 5) {
      await client.query('DELETE FROM cadastros_empresa_pendentes WHERE email=$1', [email]);
      await client.query('COMMIT');
      return res.status(429).json({ erro: 'Limite de tentativas atingido. Faça o cadastro novamente.' });
    }

    const expected = Buffer.from(registration.codigo_hash, 'hex');
    const received = Buffer.from(hashVerificationCode(codigo), 'hex');
    const matches = expected.length === received.length && crypto.timingSafeEqual(expected, received);
    if (!matches) {
      await client.query('UPDATE cadastros_empresa_pendentes SET tentativas=tentativas+1 WHERE email=$1', [email]);
      await client.query('COMMIT');
      return res.status(400).json({ erro: 'Código incorreto. Confira o e-mail e tente novamente.' });
    }

    const inserted = await client.query(
      `INSERT INTO usuarios
        (nome,email,senha_hash,tipo,telefone,cidade,nome_empresa,cnpj,razao_social,nome_fantasia,email_verificado,
         termos_versao_aceita,termos_aceitos_em,compartilhar_localizacao,videos_com_audio)
       VALUES ($1,$2,$3,'empresa',$4,$5,$6,$7,$8,$9,TRUE,$10,$11,$12,$13) RETURNING *`,
      [registration.nome,registration.email,registration.senha_hash,registration.telefone,
       registration.cidade,registration.nome_fantasia || registration.razao_social,registration.cnpj,
       registration.razao_social,registration.nome_fantasia,registration.termos_versao_aceita,
       registration.termos_aceitos_em,registration.compartilhar_localizacao,registration.videos_com_audio]
    );
    user = inserted.rows[0];
    await client.query('DELETE FROM cadastros_empresa_pendentes WHERE email=$1', [email]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ erro: 'Este e-mail ou CNPJ já está cadastrado.' });
    throw error;
  } finally {
    client.release();
  }

  req.session.regenerate(error => {
    if (error) return res.status(500).json({ erro: 'Conta criada, mas não foi possível iniciar sua sessão. Faça login.' });
    req.session.user = publicUser(user);
    req.session.save(saveError => {
      if (saveError) return res.status(500).json({ erro: 'Conta criada, mas não foi possível salvar sua sessão. Faça login.' });
      res.status(201).json({ sucesso: true, usuario: req.session.user });
    });
  });
}));

app.post('/api/cadastro', limitLogin, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const nome = clean(req.body.nome, 120);
  const email = normalizeEmail(req.body.email);
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  const tipo = clean(req.body.tipo, 20);
  const telefoneInformado = clean(req.body.telefone, 30);
  const telefone = telefoneInformado ? normalizeBrazilPhone(telefoneInformado) : '';
  const cidade = clean(req.body.cidade, 100) || 'Capelinha';
  const nomeEmpresa = clean(req.body.nomeEmpresa, 160);
  const consentError = validateSignupConsents(req.body);
  if (consentError) return res.status(400).json({ erro: consentError });
  if (nome.length < 3) return res.status(400).json({ erro: 'Informe seu nome completo.' });
  if (!validEmail(email)) return res.status(400).json({ erro: 'Informe um e-mail válido.' });
  if (senha.length < 8 || senha.length > 72) return res.status(400).json({ erro: 'A senha deve ter entre 8 e 72 caracteres.' });
  if (!['candidato', 'empresa'].includes(tipo)) return res.status(400).json({ erro: 'Tipo de cadastro inválido.' });
  if (telefoneInformado && !validBrazilPhone(telefone)) return res.status(400).json({ erro: 'Informe um telefone válido com DDD e código do Brasil (+55).' });
  if (tipo === 'empresa') return res.status(400).json({ erro: 'Use a confirmação de CNPJ e e-mail para criar uma conta empresarial.' });
  const hash = await bcrypt.hash(senha, 12);
  try {
    const result = await pool.query(
      `INSERT INTO usuarios
       (nome,email,senha_hash,tipo,telefone,cidade,nome_empresa,termos_versao_aceita,termos_aceitos_em,compartilhar_localizacao,videos_com_audio)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,$10) RETURNING *`,
      [nome,email,hash,tipo,telefone || null,cidade,tipo === 'empresa' ? nomeEmpresa : null,
       CURRENT_TERMS_VERSION,req.body.compartilharLocalizacao === true,req.body.videosComAudio === true]
    );
    req.session.regenerate(error => {
      if (error) return res.status(500).json({ erro: 'Conta criada, mas não foi possível iniciar sua sessão. Faça login.' });
      req.session.user = publicUser(result.rows[0]);
      req.session.save(async saveError => {
        if (saveError) return res.status(500).json({ erro: 'Conta criada, mas não foi possível salvar sua sessão. Faça login.' });
        await recordSecuritySession(req, result.rows[0].id);
        await recordSecurityEvent(result.rows[0].id, 'conta_criada');
        res.status(201).json({ sucesso: true, usuario: req.session.user });
      });
    });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
    throw error;
  }
}));


app.post('/api/login', limitLogin, asyncRoute(async (req, res) => {
  await securitySchemaReady.catch(error => console.warn('Autenticação adicional indisponível:', error.message));
  const email = clean(req.body.email, 160).toLowerCase();
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  if (!validEmail(email) || !senha) return res.status(400).json({ erro: 'Informe e-mail e senha.' });
  const result = await pool.query('SELECT * FROM usuarios WHERE email=$1', [email]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(senha, user.senha_hash))) {
    if (user) await recordSecurityEvent(user.id, 'login_falhou');
    return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
  }
  if (user.autenticacao_2fa_ativa && !(await findTrustedDevice(req, user.id))) {
    req.session.regenerate(error => {
      if (error) return res.status(500).json({ erro: 'Não foi possível iniciar a verificação de segurança.' });
      req.session.pendingTwoFactorUserId = user.id;
      req.session.pendingTwoFactorExpires = Date.now() + 5 * 60 * 1000;
      req.session.save(saveError => {
        if (saveError) return res.status(500).json({ erro: 'Não foi possível iniciar a verificação de segurança.' });
        res.json({ twoFactorRequired: true });
      });
    });
    return;
  }
  const contaReativada = Boolean(user.conta_hibernada_em);
  if (contaReativada) {
    await pool.query('UPDATE usuarios SET conta_hibernada_em=NULL WHERE id=$1', [user.id]);
    user.conta_hibernada_em = null;
  }
  req.session.regenerate(error => {
    if (error) return res.status(500).json({ erro: 'Não foi possível iniciar sua sessão.' });
    req.session.user = publicUser(user);
    req.session.save(async saveError => {
      if (saveError) return res.status(500).json({ erro: 'Não foi possível salvar sua sessão.' });
      const alertaSeguranca = await registerLoginDevice(req, user.id);
      await recordSecurityEvent(user.id, 'login_realizado', { dispositivo: securityDeviceName(req.get('user-agent')) });
      res.json({ sucesso: true, usuario: req.session.user, contaReativada, alertaSeguranca });
    });
  });
}));
app.post('/api/login/2fa', limitLogin, asyncRoute(async (req, res) => {
  await securitySchemaReady;
  const userId = req.session.pendingTwoFactorUserId;
  if (!userId || !req.session.pendingTwoFactorExpires || Date.now() > req.session.pendingTwoFactorExpires) {
    return res.status(401).json({ erro: 'A verificação expirou. Entre novamente.' });
  }
  const result = await pool.query('SELECT * FROM usuarios WHERE id=$1 AND autenticacao_2fa_ativa=TRUE', [userId]);
  const user = result.rows[0];
  if (!user?.autenticacao_2fa_segredo) return res.status(401).json({ erro: 'A autenticação em duas etapas não está disponível. Entre novamente.' });
  let secret;
  try { secret = decryptSecuritySecret(user.autenticacao_2fa_segredo); }
  catch (_) { return res.status(500).json({ erro: 'Não foi possível validar a autenticação em duas etapas.' }); }
  if (!verifyTotpCode(secret, req.body.codigo)) {
    await recordSecurityEvent(user.id, '2fa_codigo_invalido');
    return res.status(401).json({ erro: 'Código de autenticação incorreto.' });
  }
  const contaReativada = Boolean(user.conta_hibernada_em);
  if (contaReativada) {
    await pool.query('UPDATE usuarios SET conta_hibernada_em=NULL WHERE id=$1', [user.id]);
    user.conta_hibernada_em = null;
  }
  req.session.regenerate(error => {
    if (error) return res.status(500).json({ erro: 'Não foi possível iniciar sua sessão.' });
    req.session.user = publicUser(user);
    req.session.save(async saveError => {
      if (saveError) return res.status(500).json({ erro: 'Não foi possível salvar sua sessão.' });
      const alertaSeguranca = await registerLoginDevice(req, user.id);
      await issueTrustedDevice(res, user.id, req);
      await recordSecurityEvent(user.id, 'login_2fa_realizado', { dispositivoConfiavel: true });
      res.json({ sucesso: true, usuario: req.session.user, contaReativada, alertaSeguranca });
    });
  });
}));


app.post('/api/recuperar-senha/solicitar', limitPasswordRecovery, asyncRoute(async (req, res) => {
  await securitySchemaReady;
  const email = clean(req.body.email, 160).toLowerCase();
  if (!validEmail(email)) return res.status(400).json({ erro: 'Informe um endereço de e-mail válido.' });
  const generic = { sucesso: true, mensagem: 'Se existir uma conta com esse e-mail, enviaremos um código de recuperação.' };
  const found = await pool.query('SELECT id,email FROM usuarios WHERE email=$1', [email]);
  if (!found.rowCount) return res.json(generic);
  const user = found.rows[0];
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await pool.query(
    `INSERT INTO recuperacao_senhas(usuario_id,codigo_hash,expira_em,tentativas,token_hash,token_expira_em,atualizado_em)
     VALUES($1,$2,NOW() + INTERVAL '10 minutes',0,NULL,NULL,NOW())
     ON CONFLICT(usuario_id) DO UPDATE SET codigo_hash=EXCLUDED.codigo_hash,expira_em=EXCLUDED.expira_em,
       tentativas=0,token_hash=NULL,token_expira_em=NULL,atualizado_em=NOW()`,
    [user.id, hashVerificationCode(code)]
  );
  try {
    await sendPasswordRecoveryEmail(user.email, code);
  } catch (error) {
    await pool.query('DELETE FROM recuperacao_senhas WHERE usuario_id=$1', [user.id]);
    console.error('Falha ao enviar código de recuperação:', error.message);
    return res.status(503).json({ erro: 'Não foi possível enviar o código agora. Tente novamente mais tarde.' });
  }
  res.json(generic);
}));

app.post('/api/recuperar-senha/confirmar-codigo', limitPasswordRecovery, asyncRoute(async (req, res) => {
  await securitySchemaReady;
  const email = clean(req.body.email, 160).toLowerCase();
  const code = clean(req.body.codigo, 6);
  if (!validEmail(email) || !/^\\d{6}$/.test(code)) return res.status(400).json({ erro: 'Informe o e-mail e o código de 6 dígitos.' });
  const result = await pool.query(
    `SELECT r.*,u.email FROM recuperacao_senhas r
     JOIN usuarios u ON u.id=r.usuario_id WHERE u.email=$1`,
    [email]
  );
  if (!result.rowCount) return res.status(400).json({ erro: 'Código inválido ou expirado. Solicite outro código.' });
  const recovery = result.rows[0];
  if (!recovery.codigo_hash || new Date(recovery.expira_em).getTime() <= Date.now()) {
    await pool.query('DELETE FROM recuperacao_senhas WHERE usuario_id=$1', [recovery.usuario_id]);
    return res.status(400).json({ erro: 'Código inválido ou expirado. Solicite outro código.' });
  }
  if (recovery.tentativas >= 5) {
    await pool.query('DELETE FROM recuperacao_senhas WHERE usuario_id=$1', [recovery.usuario_id]);
    return res.status(429).json({ erro: 'Limite de tentativas atingido. Solicite um novo código.' });
  }
  const suppliedHash = hashVerificationCode(code);
  const expected = Buffer.from(recovery.codigo_hash, 'hex');
  const supplied = Buffer.from(suppliedHash, 'hex');
  const valid = expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
  if (!valid) {
    await pool.query('UPDATE recuperacao_senhas SET tentativas=tentativas+1 WHERE usuario_id=$1', [recovery.usuario_id]);
    return res.status(400).json({ erro: 'Código incorreto. Confira o e-mail e tente novamente.' });
  }
  const resetToken = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    `UPDATE recuperacao_senhas SET codigo_hash=NULL,token_hash=$1,
       token_expira_em=NOW() + INTERVAL '10 minutes',tentativas=0,atualizado_em=NOW()
     WHERE usuario_id=$2`,
    [hashVerificationCode(resetToken), recovery.usuario_id]
  );
  res.json({ sucesso: true, resetToken });
}));

app.post('/api/recuperar-senha/redefinir', limitPasswordRecovery, asyncRoute(async (req, res) => {
  await securitySchemaReady;
  const resetToken = clean(req.body.resetToken, 100);
  const novaSenha = typeof req.body.novaSenha === 'string' ? req.body.novaSenha : '';
  if (!resetToken || novaSenha.length < 8 || novaSenha.length > 72) {
    return res.status(400).json({ erro: 'A nova senha deve ter entre 8 e 72 caracteres.' });
  }
  const tokenHash = hashVerificationCode(resetToken);
  const result = await pool.query(
    'SELECT usuario_id FROM recuperacao_senhas WHERE token_hash=$1 AND token_expira_em>NOW()',
    [tokenHash]
  );
  if (!result.rowCount) return res.status(400).json({ erro: 'A confirmação expirou. Solicite um novo código.' });
  const userId = result.rows[0].usuario_id;
  const passwordHash = await bcrypt.hash(novaSenha, 12);
  await pool.query('UPDATE usuarios SET senha_hash=$1 WHERE id=$2', [passwordHash, userId]);
  await pool.query('DELETE FROM sessoes WHERE sess->\'user\'->>\'id\'=$1', [String(userId)]);
  await pool.query('DELETE FROM sessoes_dispositivos WHERE usuario_id=$1', [userId]);
  await pool.query('DELETE FROM dispositivos_confiaveis WHERE usuario_id=$1', [userId]);
  await pool.query('DELETE FROM recuperacao_senhas WHERE usuario_id=$1', [userId]);
  await recordSecurityEvent(userId, 'senha_redefinida_por_email');
  res.json({ sucesso: true, mensagem: 'Senha alterada com sucesso. Entre com sua nova senha.' });
}));

app.get('/api/seguranca/resumo', auth, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const result = await pool.query('SELECT autenticacao_2fa_ativa FROM usuarios WHERE id=$1', [req.session.user.id]);
  res.json({ autenticacaoDuasEtapas: result.rows[0]?.autenticacao_2fa_ativa === true });
}));
app.post('/api/seguranca/senha', auth, limitLogin, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const atual = typeof req.body.senhaAtual === 'string' ? req.body.senhaAtual : '';
  const nova = typeof req.body.novaSenha === 'string' ? req.body.novaSenha : '';
  if (!atual || nova.length < 8 || nova.length > 72) return res.status(400).json({ erro: 'A nova senha deve ter entre 8 e 72 caracteres.' });
  const found = await pool.query('SELECT senha_hash FROM usuarios WHERE id=$1', [req.session.user.id]);
  if (!found.rowCount || !(await bcrypt.compare(atual, found.rows[0].senha_hash))) return res.status(401).json({ erro: 'A senha atual está incorreta.' });
  const hash = await bcrypt.hash(nova,12);
  await pool.query('UPDATE usuarios SET senha_hash=$1 WHERE id=$2', [hash, req.session.user.id]);
  await pool.query('DELETE FROM dispositivos_confiaveis WHERE usuario_id=$1', [req.session.user.id]);
  clearTrustedDeviceCookie(res);
  await pool.query("DELETE FROM sessoes WHERE sess->'user'->>'id'=$1 AND sid<>$2", [String(req.session.user.id), req.sessionID]);
  await pool.query('DELETE FROM sessoes_dispositivos WHERE usuario_id=$1 AND session_id<>$2', [req.session.user.id, req.sessionID]);
  await recordSecurityEvent(req.session.user.id, 'senha_alterada');
  res.json({ sucesso:true, mensagem:'Senha alterada. Os outros dispositivos foram desconectados.' });
}));
app.post('/api/seguranca/2fa/iniciar', auth, limitLogin, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  const account = await pool.query('SELECT email,senha_hash,autenticacao_2fa_ativa FROM usuarios WHERE id=$1', [req.session.user.id]);
  if (!account.rowCount || !(await bcrypt.compare(senha, account.rows[0].senha_hash))) return res.status(401).json({ erro:'Confirme sua senha para configurar a autenticação em duas etapas.' });
  if (account.rows[0].autenticacao_2fa_ativa) return res.status(409).json({ erro:'A autenticação em duas etapas já está ativa.' });
  const secret = createTotpSecret();
  await pool.query('UPDATE usuarios SET autenticacao_2fa_segredo=$1 WHERE id=$2', [encryptSecuritySecret(secret), req.session.user.id]);
  const label = encodeURIComponent('ConectaTrabalho:' + account.rows[0].email);
  const uri = 'otpauth://totp/' + label + '?secret=' + secret + '&issuer=ConectaTrabalho&algorithm=SHA1&digits=6&period=30';
  res.json({ segredo:secret, uri });
}));
app.post('/api/seguranca/2fa/ativar', auth, limitLogin, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const result = await pool.query('SELECT autenticacao_2fa_segredo,autenticacao_2fa_ativa FROM usuarios WHERE id=$1', [req.session.user.id]);
  if (!result.rowCount || !result.rows[0].autenticacao_2fa_segredo) return res.status(400).json({ erro:'Inicie a configuração antes de confirmar.' });
  if (result.rows[0].autenticacao_2fa_ativa) return res.status(409).json({ erro:'A autenticação em duas etapas já está ativa.' });
  const secret = decryptSecuritySecret(result.rows[0].autenticacao_2fa_segredo);
  if (!verifyTotpCode(secret, req.body.codigo)) return res.status(400).json({ erro:'Código inválido. Confira o aplicativo autenticador e tente novamente.' });
  await pool.query('UPDATE usuarios SET autenticacao_2fa_ativa=TRUE WHERE id=$1', [req.session.user.id]);
  await recordSecurityEvent(req.session.user.id, '2fa_ativada');
  res.json({ sucesso:true, ativa:true });
}));
app.delete('/api/seguranca/2fa', auth, limitLogin, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  const result = await pool.query('SELECT senha_hash,autenticacao_2fa_segredo,autenticacao_2fa_ativa FROM usuarios WHERE id=$1', [req.session.user.id]);
  if (!result.rowCount || !(await bcrypt.compare(senha,result.rows[0].senha_hash))) return res.status(401).json({ erro:'Senha incorreta.' });
  if (!result.rows[0].autenticacao_2fa_ativa || !result.rows[0].autenticacao_2fa_segredo) return res.status(400).json({ erro:'A autenticação em duas etapas não está ativa.' });
  if (!verifyTotpCode(decryptSecuritySecret(result.rows[0].autenticacao_2fa_segredo),req.body.codigo)) return res.status(401).json({ erro:'Código de autenticação incorreto.' });
  await pool.query('UPDATE usuarios SET autenticacao_2fa_ativa=FALSE,autenticacao_2fa_segredo=NULL WHERE id=$1', [req.session.user.id]);
  await pool.query('DELETE FROM dispositivos_confiaveis WHERE usuario_id=$1', [req.session.user.id]);
  clearTrustedDeviceCookie(res);
  await recordSecurityEvent(req.session.user.id, '2fa_desativada');
  res.json({ sucesso:true, ativa:false });
}));
app.get('/api/seguranca/sessoes', auth, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const result = await pool.query(
    `SELECT d.session_id,d.user_agent,d.ip_address,d.criado_em,d.ultimo_acesso_em,
       (d.session_id=$2) AS atual,
       (s.sid IS NOT NULL) AS ativo
     FROM sessoes_dispositivos d
     LEFT JOIN sessoes s ON s.sid=d.session_id AND s.expire>NOW()
       AND s.sess->'user'->>'id'=$1::text
     WHERE d.usuario_id=$1
     ORDER BY d.ultimo_acesso_em DESC LIMIT 30`,
    [req.session.user.id, req.sessionID]
  );
  res.json({ sessoes:result.rows.map(row => {
    const dispositivo = securityDeviceName(row.user_agent);
    let marca = 'Não identificada';
    let modelo = dispositivo;
    let tipo = 'Dispositivo';
    if (/^iPhone/i.test(dispositivo)) { marca = 'Apple'; modelo = 'iPhone'; tipo = 'Celular'; }
    else if (/^iPad/i.test(dispositivo)) { marca = 'Apple'; modelo = 'iPad'; tipo = 'Tablet'; }
    else if (/^Samsung/i.test(dispositivo)) { marca = 'Samsung'; modelo = dispositivo.replace(/^Samsung\\s*/, '').replace(/\\s*·\\s*(Celular|Tablet)$/i, ''); tipo = /Tablet/i.test(dispositivo) ? 'Tablet' : 'Celular'; }
    else if (/^moto/i.test(dispositivo)) { marca = 'Motorola'; modelo = dispositivo.replace(/\\s*·\\s*Celular$/i, ''); tipo = 'Celular'; }
    else if (/^Notebook$/i.test(dispositivo)) { marca = 'Não identificada'; modelo = 'Notebook'; tipo = 'Notebook'; }
    else if (/^Celular Android$/i.test(dispositivo)) { marca = 'Não identificada'; modelo = 'Android'; tipo = 'Celular'; }
    return { id:row.session_id, dispositivo, marca, modelo, tipo, navegador:clean(row.user_agent,180), ip:row.ip_address, criadaEm:row.criado_em, ultimoAcessoEm:row.ultimo_acesso_em, atual:row.atual, ativo:row.ativo };
  }) });
}));
app.delete('/api/seguranca/sessoes/:id', auth, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  if (req.params.id === req.sessionID) return res.status(400).json({ erro:'Use Sair para encerrar o dispositivo atual.' });
  const removed = await pool.query(
    "DELETE FROM sessoes WHERE sid=$1 AND sess->'user'->>'id'=$2 RETURNING sid",
    [req.params.id,String(req.session.user.id)]
  );
  if (!removed.rowCount) return res.status(404).json({ erro:'Sessão não encontrada ou já encerrada.' });
  await recordSecurityEvent(req.session.user.id,'sessao_encerrada');
  res.json({ sucesso:true });
}));
app.delete('/api/seguranca/dispositivos/:id', auth, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  if (req.params.id === req.sessionID) return res.status(400).json({ erro:'Não é possível excluir o dispositivo desta sessão.' });
  const active = await pool.query(
    "SELECT 1 FROM sessoes WHERE sid=$1 AND expire>NOW() AND sess->'user'->>'id'=$2 LIMIT 1",
    [req.params.id,String(req.session.user.id)]
  );
  if (active.rowCount) return res.status(409).json({ erro:'Desconecte o dispositivo antes de excluí-lo.' });
  const removed = await pool.query(
    'DELETE FROM sessoes_dispositivos WHERE session_id=$1 AND usuario_id=$2 RETURNING session_id',
    [req.params.id,req.session.user.id]
  );
  if (!removed.rowCount) return res.status(404).json({ erro:'Registro do dispositivo não encontrado.' });
  await recordSecurityEvent(req.session.user.id,'dispositivo_removido');
  res.json({ sucesso:true });
}));
app.post('/api/seguranca/sessoes/encerrar-outras', auth, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const removed = await pool.query(
    "DELETE FROM sessoes WHERE sess->'user'->>'id'=$1 AND sid<>$2 RETURNING sid",
    [String(req.session.user.id),req.sessionID]
  );
  await recordSecurityEvent(req.session.user.id,'outras_sessoes_encerradas',{ total:removed.rowCount });
  res.json({ sucesso:true, total:removed.rowCount });
}));
app.get('/api/seguranca/historico', auth, asyncRoute(async (req,res) => {
  await securitySchemaReady;
  const result = await pool.query('SELECT tipo,detalhes,criado_em FROM eventos_seguranca WHERE usuario_id=$1 ORDER BY criado_em DESC LIMIT 50', [req.session.user.id]);
  const labels = { novo_dispositivo:'Novo dispositivo acessou sua conta', login_realizado:'Login realizado',login_2fa_realizado:'Login com autenticação em duas etapas',login_falhou:'Tentativa de login inválida',senha_alterada:'Senha alterada','2fa_ativada':'Autenticação em duas etapas ativada','2fa_desativada':'Autenticação em duas etapas desativada','2fa_codigo_invalido':'Código de autenticação inválido',sessao_encerrada:'Sessão encerrada',dispositivo_removido:'Dispositivo removido da lista',outras_sessoes_encerradas:'Outras sessões encerradas' };
  res.json({ eventos:result.rows.map(row=>({ titulo:labels[row.tipo]||'Atividade de segurança',data:row.criado_em,detalhes:row.detalhes||{} })) });
}));

app.post('/api/conta/hibernar', auth, limitLogin, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  if (!senha) return res.status(400).json({ erro: 'Informe sua senha para confirmar a hibernação.' });
  const result = await pool.query('SELECT senha_hash FROM usuarios WHERE id=$1 AND conta_hibernada_em IS NULL', [req.session.user.id]);
  if (!result.rowCount) return res.status(404).json({ erro: 'Conta não encontrada ou já está hibernada.' });
  if (!(await bcrypt.compare(senha, result.rows[0].senha_hash))) return res.status(401).json({ erro: 'A senha informada está incorreta.' });
  await pool.query('UPDATE usuarios SET conta_hibernada_em=NOW() WHERE id=$1', [req.session.user.id]);
  await pool.query("DELETE FROM sessoes WHERE sess->'user'->>'id'=$1", [String(req.session.user.id)]);
  await pool.query('DELETE FROM sessoes_dispositivos WHERE usuario_id=$1', [req.session.user.id]).catch(() => {});
  req.session.destroy(error => {
    if (error) return res.status(500).json({ erro: 'A conta foi hibernada, mas não foi possível encerrar a sessão. Saia da conta.' });
    res.clearCookie('conecta.sid');
    res.json({ sucesso: true, mensagem: 'Sua conta entrou em hibernação. Para reativá-la, entre novamente com seu e-mail e senha.' });
  });
}));
app.post('/api/conta/excluir', auth, limitLogin, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
  const confirmacao = clean(req.body.confirmacao, 30);
  if (!senha) return res.status(400).json({ erro: 'Informe sua senha para confirmar a exclusão.' });
  if (confirmacao !== 'EXCLUIR CONTA') {
    return res.status(400).json({ erro: 'Digite EXCLUIR CONTA para confirmar a exclusão permanente.' });
  }

  const client = await pool.connect();
  const storageKeys = new Set();
  const addStorageKey = value => {
    if (typeof value !== 'string' || !value || value.startsWith('data:') || /^https?:\/\//i.test(value)) return;
    storageKeys.add(value.startsWith('s3:') ? value.slice(3) : value);
  };
  const collectJsonKeys = value => {
    if (!value) return;
    if (Array.isArray(value)) return value.forEach(collectJsonKeys);
    if (typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      if (['storage_key', 'arquivo_storage_key', 'curriculo_storage_key'].includes(key)) addStorageKey(item);
      else if (item && typeof item === 'object') collectJsonKeys(item);
    }
  };

  try {
    await client.query('BEGIN');
    const account = await client.query(
      'SELECT senha_hash,foto_perfil,banner_perfil FROM usuarios WHERE id=$1 FOR UPDATE',
      [req.session.user.id]
    );
    if (!account.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ erro: 'Conta não encontrada.' });
    }
    if (!(await bcrypt.compare(senha, account.rows[0].senha_hash))) {
      await client.query('ROLLBACK');
      return res.status(401).json({ erro: 'A senha informada está incorreta.' });
    }

    addStorageKey(account.rows[0].foto_perfil);
    addStorageKey(account.rows[0].banner_perfil);

    const companyPhotos = await client.query('SELECT imagem FROM fotos_empresa WHERE empresa_id=$1', [req.session.user.id]);
    companyPhotos.rows.forEach(row => addStorageKey(row.imagem));

    const publicationMedia = await client.query('SELECT storage_key FROM publicacao_midias WHERE autor_id=$1', [req.session.user.id]);
    publicationMedia.rows.forEach(row => addStorageKey(row.storage_key));

    const education = await client.query('SELECT midias FROM formacoes_academicas WHERE candidato_id=$1', [req.session.user.id]);
    education.rows.forEach(row => collectJsonKeys(row.midias));

    const applications = await client.query(
      `SELECT c.curriculo_storage_key,c.respostas
       FROM candidaturas c
       LEFT JOIN vagas v ON v.id=c.vaga_id
       WHERE c.candidato_id=$1 OR v.empresa_id=$1`,
      [req.session.user.id]
    );
    applications.rows.forEach(row => {
      addStorageKey(row.curriculo_storage_key);
      collectJsonKeys(row.respostas);
    });

    // Não confirma a exclusão enquanto houver arquivos próprios que o Object Storage não conseguiu remover.
    if (storageKeys.size && !s3) {
      await client.query('ROLLBACK');
      return res.status(503).json({ erro: 'O armazenamento de arquivos está indisponível. Tente novamente mais tarde; sua conta não foi excluída.' });
    }
    const keys = [...storageKeys];
    for (let index = 0; index < keys.length; index += 5) {
      const results = await Promise.allSettled(keys.slice(index, index + 5).map(Key =>
        s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key }))
      ));
      if (results.some(result => result.status === 'rejected')) {
        await client.query('ROLLBACK');
        console.error('Falha ao remover arquivos durante exclusão de conta:', results.filter(result => result.status === 'rejected').length);
        return res.status(503).json({ erro: 'Não foi possível remover todos os arquivos da conta. Nenhum registro da conta foi excluído; tente novamente.' });
      }
    }

    await client.query("DELETE FROM sessoes WHERE sess->'user'->>'id'=$1", [String(req.session.user.id)]);
    const removed = await client.query('DELETE FROM usuarios WHERE id=$1 RETURNING id', [req.session.user.id]);
    if (!removed.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ erro: 'Conta não encontrada.' });
    }
    await client.query('COMMIT');
    req.session.destroy(error => {
      if (error) {
        res.clearCookie('conecta.sid');
        return res.json({ sucesso: true, mensagem: 'Conta excluída permanentemente.' });
      }
      res.clearCookie('conecta.sid');
      return res.json({ sucesso: true, mensagem: 'Conta excluída permanentemente.' });
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}));

app.post('/api/logout', (req, res) => {
  if (req.session.user) recordSecurityEvent(req.session.user.id, 'logout_realizado');
  if (req.sessionID) pool.query('DELETE FROM sessoes_dispositivos WHERE session_id=$1', [req.sessionID]).catch(() => {});
  req.session.destroy(error => {
    if (error) return res.status(500).json({ erro: 'Não foi possível sair da conta.' });
    res.clearCookie('conecta.sid');
    res.json({ sucesso: true });
  });
});
app.get('/api/me', asyncRoute(async (req, res) => {
  const user = req.session.user;
  if (!user) return res.json({ usuario: null });
  await profileSchemaReady;
  const accountState = await pool.query('SELECT conta_hibernada_em FROM usuarios WHERE id=$1', [user.id]);
  if (!accountState.rowCount || accountState.rows[0].conta_hibernada_em) {
    return req.session.destroy(() => { res.clearCookie('conecta.sid'); res.json({ usuario: null }); });
  }

  // Mantém a foto da empresa sincronizada com o banco, mesmo em sessões
  // iniciadas antes da inclusão ou substituição do logotipo.
  if (user.tipo === 'empresa') {
    await profileSchemaReady;
    const result = await pool.query(
      "SELECT foto_perfil FROM usuarios WHERE id=$1 AND tipo='empresa'",
      [user.id]
    );
    if (result.rowCount) {
      user.fotoPerfil = imageReference(user.id, 'foto_perfil', result.rows[0].foto_perfil);
    } else {
      user.fotoPerfil = null;
    }
  }

  res.json({ usuario: user });
}));
app.get('/api/imagens/empresa/:empresaId/:fotoId', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query('SELECT f.imagem FROM fotos_empresa f JOIN usuarios u ON u.id=f.empresa_id WHERE f.id=$1 AND f.empresa_id=$2 AND u.conta_hibernada_em IS NULL', [req.params.fotoId, req.params.empresaId]);
  if (!result.rowCount) return res.status(404).end();
  const value = result.rows[0].imagem;
  if (typeof value !== 'string' || !value.startsWith('s3:') || !s3) return res.status(404).end();
  const object = await s3.send(new GetObjectCommand({ Bucket: storageBucket, Key: value.slice(3) }));
  res.type(imageContentTypeFromKey(value.slice(3)))
    .set('Cache-Control', 'public, max-age=31536000, immutable');
  if (object.Body && typeof object.Body.pipe === 'function') return object.Body.pipe(res);
  if (object.Body && typeof object.Body.transformToByteArray === 'function') return res.send(Buffer.from(await object.Body.transformToByteArray()));
  return res.status(502).end();
}));
app.get('/api/imagens/perfil/:id/:tipo', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const field = req.params.tipo === 'foto' ? 'foto_perfil'
    : req.params.tipo === 'banner' ? 'banner_perfil' : null;
  if (!field) return res.status(404).end();
  const result = await pool.query(
    "SELECT id,tipo,foto_perfil,banner_perfil,visibilidade_foto,perfil_publico,conta_hibernada_em FROM usuarios WHERE id=$1 AND tipo IN ('candidato','empresa')",
    [req.params.id]
  );
  if (!result.rowCount) return res.status(404).end();
  const profile = result.rows[0];
  if (profile.conta_hibernada_em) return res.status(404).end();
  const owner = req.session.user && String(req.session.user.id) === String(profile.id);
  if (field === 'foto_perfil' && req.session.user && !owner) {
    const viewerPreference = await pool.query(
      'SELECT exibir_fotos_perfil FROM usuarios WHERE id=$1',
      [req.session.user.id]
    );
    if (viewerPreference.rows[0]?.exibir_fotos_perfil === false) {
      const placeholder = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="#e3e6ea"/><circle cx="48" cy="35" r="17" fill="#9aa3ad"/><path d="M16 88c2-19 14-29 32-29s30 10 32 29" fill="#9aa3ad"/></svg>';
      res.set('Cache-Control', 'private, no-store').type('image/svg+xml').send(placeholder);
      return;
    }
  }
  if (!owner && field === 'foto_perfil') {
    const visibility = profile.visibilidade_foto || 'todos';
    if (!(visibility === 'todos' || (visibility === 'usuarios' && Boolean(req.session.user)))) {
      return res.status(403).end();
    }
  }
  if (profile.tipo === 'candidato' && !owner && field === 'banner_perfil' && !profile.perfil_publico) return res.status(403).end();
  const value = profile[field];
  if (!value) return res.status(404).end();
  res.set('Cache-Control', 'private, no-store');
  if (typeof value === 'string' && value.startsWith('data:image/jpeg;base64,')) {
    return res.type('image/jpeg').send(Buffer.from(value.slice(value.indexOf(',') + 1), 'base64'));
  }
  if (typeof value !== 'string' || !value.startsWith('s3:') || !s3) return res.status(404).end();
  const object = await s3.send(new GetObjectCommand({ Bucket: storageBucket, Key: value.slice(3) }));
  res.type(imageContentTypeFromKey(value.slice(3)));
  if (object.Body && typeof object.Body.pipe === 'function') return object.Body.pipe(res);
  if (object.Body && typeof object.Body.transformToByteArray === 'function') {
    return res.send(Buffer.from(await object.Body.transformToByteArray()));
  }
  return res.status(502).end();
}));

app.get('/api/perfil', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    `SELECT nome,email,telefone,cidade,foto_perfil,titulo_profissional,resumo_profissional,
      objetivo_profissional,tipo_oportunidade,modalidade_preferida,experiencias,formacao,
      competencias,curriculo_url,banner_perfil,visibilidade_foto,perfil_publico FROM usuarios WHERE id=$1 AND tipo='candidato'`,
    [req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado.' });
  const profile = result.rows[0];
  req.session.user.fotoPerfil = imageReference(req.session.user.id, 'foto_perfil', profile.foto_perfil);
  profile.foto_perfil = imageReference(req.session.user.id, 'foto_perfil', profile.foto_perfil);
  profile.banner_perfil = imageReference(req.session.user.id, 'banner_perfil', profile.banner_perfil);
  res.json({ perfil: profile });
}));

app.put('/api/perfil', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const fields = {
    telefone: clean(req.body.telefone, 30), cidade: clean(req.body.cidade, 100) || 'Capelinha',
    foto: req.body.foto_perfil, titulo: clean(req.body.titulo_profissional, 120),
    resumo: clean(req.body.resumo_profissional, 3000), objetivo: clean(req.body.objetivo_profissional, 2000),
    tipo: clean(req.body.tipo_oportunidade, 80), modalidade: clean(req.body.modalidade_preferida, 40),
    experiencias: clean(req.body.experiencias, 5000), formacao: clean(req.body.formacao, 4000),
    competencias: clean(req.body.competencias, 2000), curriculo: clean(req.body.curriculo_url, 500)
  };
  if (fields.curriculo && !/^https:\/\//i.test(fields.curriculo)) {
    return res.status(400).json({ erro: 'Informe um link HTTPS válido para o currículo.' });
  }
  if (fields.foto !== undefined && fields.foto !== null && fields.foto !== '') {
    if (typeof fields.foto !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(fields.foto) || fields.foto.length > 1400000) {
      return res.status(400).json({ erro: 'A foto não pôde ser processada ou ultrapassou o limite permitido.' });
    }
  }
  const current = await pool.query("SELECT foto_perfil FROM usuarios WHERE id=$1 AND tipo='candidato'", [req.session.user.id]);
  if (!current.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado.' });
  let newPhoto = current.rows[0].foto_perfil;
  let uploadedPhoto = null;
  if (fields.foto) {
    uploadedPhoto = await uploadProfileImage(req.session.user.id, 'foto_perfil', fields.foto);
    newPhoto = uploadedPhoto;
  }
  try {
    const result = await pool.query(
      `UPDATE usuarios SET telefone=$1,cidade=$2,foto_perfil=$3,
        titulo_profissional=$4,resumo_profissional=$5,objetivo_profissional=$6,
        tipo_oportunidade=$7,modalidade_preferida=$8,experiencias=$9,formacao=$10,
        competencias=$11,curriculo_url=$12
       WHERE id=$13 AND tipo='candidato' RETURNING foto_perfil`,
      [fields.telefone || null,fields.cidade,newPhoto,fields.titulo,fields.resumo,fields.objetivo,
        fields.tipo,fields.modalidade,fields.experiencias,fields.formacao,fields.competencias,
        fields.curriculo,req.session.user.id]
    );
    if (!result.rowCount) {
      await deleteStoredImage(uploadedPhoto);
      return res.status(404).json({ erro: 'Perfil não encontrado.' });
    }
    if (uploadedPhoto) await deleteStoredImage(current.rows[0].foto_perfil);
    req.session.user.telefone = fields.telefone || null;
    req.session.user.cidade = fields.cidade;
    req.session.user.fotoPerfil = imageReference(req.session.user.id, 'foto_perfil', result.rows[0].foto_perfil);
    res.json({ sucesso: true, fotoPerfil: req.session.user.fotoPerfil });
  } catch (error) {
    await deleteStoredImage(uploadedPhoto);
    throw error;
  }
}));

const academicMediaTypes = {
  'image/png':'png','image/jpeg':'jpg','image/webp':'webp','application/pdf':'pdf',
  'application/msword':'doc','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx',
  'application/vnd.ms-powerpoint':'ppt','application/vnd.openxmlformats-officedocument.presentationml.presentation':'pptx'
};
const saveAcademicMedia = async (userId, items, previous = []) => {
  if (!Array.isArray(items) || items.length > 5) throw Object.assign(new Error('Você pode adicionar até 5 itens de mídia.'),{statusCode:400});
  const saved = [];
  let totalBytes = 0;
  for (const item of items) {
    if (item && typeof item.url === 'string') {
      const parsed = new URL(item.url);
      if (!['http:','https:'].includes(parsed.protocol)) throw Object.assign(new Error('Link de mídia inválido.'),{statusCode:400});
      saved.push({nome:clean(item.nome,255),url:parsed.toString()});
      continue;
    }
    if (item && typeof item.storage_key === 'string' && item.storage_key.startsWith('formacoes/')) {
      totalBytes += Number(item.tamanho)||0;
      if (totalBytes > 50*1024*1024) throw Object.assign(new Error('O tamanho total dos arquivos de mídia não pode ultrapassar 50 MB.'),{statusCode:400});
      saved.push({nome:clean(item.nome,255),tipo:clean(item.tipo,120),tamanho:Number(item.tamanho)||0,storage_key:item.storage_key});
      continue;
    }
    if (!item || typeof item.conteudo !== 'string') throw Object.assign(new Error('Arquivo de mídia inválido.'),{statusCode:400});
    const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(item.conteudo);
    if (!match || !academicMediaTypes[match[1]]) throw Object.assign(new Error('Formato de mídia não permitido.'),{statusCode:400});
    const body = Buffer.from(match[2],'base64');
    totalBytes += body.length;
    if (!body.length || totalBytes > 50*1024*1024) throw Object.assign(new Error('O tamanho total dos arquivos de mídia não pode ultrapassar 50 MB.'),{statusCode:400});
    if (!s3) throw Object.assign(new Error('O armazenamento de arquivos está indisponível.'),{statusCode:503});
    const ext = academicMediaTypes[match[1]];
    const key = 'formacoes/' + userId + '/' + crypto.randomUUID() + '.' + ext;
    await s3.send(new PutObjectCommand({Bucket:storageBucket,Key:key,Body:body,ContentType:match[1],CacheControl:'private, no-store'}));
    saved.push({nome:clean(item.nome,255)||('arquivo.'+ext),tipo:match[1],tamanho:body.length,storage_key:key});
  }
  const retained = new Set(saved.map(item=>item.storage_key).filter(Boolean));
  for (const item of previous) if (item.storage_key && !retained.has(item.storage_key)) {
    await s3?.send(new DeleteObjectCommand({Bucket:storageBucket,Key:item.storage_key})).catch(()=>{});
  }
  return saved;
};
const academicPayload = async (req, previousMedia = []) => {
  const b=req.body||{};
  const institution=clean(b.instituicao,180), diploma=clean(b.diploma,180), area=clean(b.area_estudo,180);
  const startMonth=Number(b.mes_inicio), startYear=Number(b.ano_inicio);
  const endMonth=b.em_andamento?null:(Number(b.mes_fim)||null), endYear=b.em_andamento?null:(Number(b.ano_fim)||null);
  const currentYear=new Date().getFullYear();
  if(!institution) throw Object.assign(new Error('Informe a instituição de ensino.'),{statusCode:400});
  if(!Number.isInteger(startMonth)||startMonth<1||startMonth>12||!Number.isInteger(startYear)||startYear<1900||startYear>currentYear+10) throw Object.assign(new Error('Informe um mês e ano de início válidos.'),{statusCode:400});
  if(!b.em_andamento && endYear!==null && (!Number.isInteger(endMonth)||endMonth<1||endMonth>12||endYear<startYear||(endYear===startYear&&endMonth<startMonth))) throw Object.assign(new Error('Confira a data de término.'),{statusCode:400});
  const skills=Array.isArray(b.competencias)?b.competencias.map(v=>clean(v,60)).filter(Boolean).slice(0,5):[];
  const media=await saveAcademicMedia(req.session.user.id,Array.isArray(b.midias)?b.midias:[],previousMedia);
  return {instituicao:institution,diploma,area_estudo:area,mes_inicio:startMonth,ano_inicio:startYear,mes_fim:endMonth,ano_fim:endYear,em_andamento:Boolean(b.em_andamento),nota:clean(b.nota,200),atividades:clean(b.atividades,500),descricao:clean(b.descricao,1000),competencias:JSON.stringify(skills),midias:JSON.stringify(media),notificar_rede:b.notificar_rede!==false};
};
app.get('/api/perfil/formacoes-academicas', role('candidato'), asyncRoute(async (req,res)=>{
  await profileSchemaReady;
  const result=await pool.query('SELECT * FROM formacoes_academicas WHERE candidato_id=$1 ORDER BY ano_inicio DESC,mes_inicio DESC,criada_em DESC',[req.session.user.id]);
  const formacoes=result.rows.map(row=>({...row,midias:(row.midias||[]).map((item,index)=>({...item,download_url:item.storage_key?'/api/perfil/formacoes-academicas/'+row.id+'/midia/'+index:null}))}));
  res.json({formacoes});
}));
app.post('/api/perfil/formacoes-academicas', role('candidato'), asyncRoute(async(req,res)=>{
  await profileSchemaReady;
  const count=await pool.query('SELECT COUNT(*)::int AS total FROM formacoes_academicas WHERE candidato_id=$1',[req.session.user.id]);
  if(count.rows[0].total>=20)return res.status(400).json({erro:'Você pode cadastrar até 20 formações acadêmicas.'});
  const p=await academicPayload(req,[]);
  const result=await pool.query(
    'INSERT INTO formacoes_academicas (candidato_id,instituicao,diploma,area_estudo,mes_inicio,ano_inicio,mes_fim,ano_fim,em_andamento,nota,atividades,descricao,competencias,midias,notificar_rede) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15) RETURNING *',
    [req.session.user.id,p.instituicao,p.diploma,p.area_estudo,p.mes_inicio,p.ano_inicio,p.mes_fim,p.ano_fim,p.em_andamento,p.nota,p.atividades,p.descricao,p.competencias,p.midias,p.notificar_rede]
  );
  res.status(201).json({formacao:result.rows[0]});
}));
app.put('/api/perfil/formacoes-academicas/:id', role('candidato'), asyncRoute(async(req,res)=>{
  await profileSchemaReady;
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({erro:'Formação inválida.'});
  const existing=await pool.query('SELECT * FROM formacoes_academicas WHERE id=$1 AND candidato_id=$2',[id,req.session.user.id]);
  if(!existing.rowCount)return res.status(404).json({erro:'Formação acadêmica não encontrada.'});
  const p=await academicPayload(req,existing.rows[0].midias||[]);
  const result=await pool.query(
    'UPDATE formacoes_academicas SET instituicao=$1,diploma=$2,area_estudo=$3,mes_inicio=$4,ano_inicio=$5,mes_fim=$6,ano_fim=$7,em_andamento=$8,nota=$9,atividades=$10,descricao=$11,competencias=$12::jsonb,midias=$13::jsonb,notificar_rede=$14,atualizada_em=NOW() WHERE id=$15 AND candidato_id=$16 RETURNING *',
    [p.instituicao,p.diploma,p.area_estudo,p.mes_inicio,p.ano_inicio,p.mes_fim,p.ano_fim,p.em_andamento,p.nota,p.atividades,p.descricao,p.competencias,p.midias,p.notificar_rede,id,req.session.user.id]
  );
  res.json({formacao:result.rows[0]});
}));
app.delete('/api/perfil/formacoes-academicas/:id', role('candidato'), asyncRoute(async(req,res)=>{
  await profileSchemaReady;
  const id=Number(req.params.id);
  const result=await pool.query('DELETE FROM formacoes_academicas WHERE id=$1 AND candidato_id=$2 RETURNING midias',[id,req.session.user.id]);
  if(!result.rowCount)return res.status(404).json({erro:'Formação acadêmica não encontrada.'});
  for(const item of result.rows[0].midias||[])if(item.storage_key&&s3)await s3.send(new DeleteObjectCommand({Bucket:storageBucket,Key:item.storage_key})).catch(()=>{});
  res.json({sucesso:true});
}));
app.get('/api/perfil/formacoes-academicas/:id/midia/:index', auth, asyncRoute(async(req,res)=>{
  await profileSchemaReady;
  const id=Number(req.params.id), index=Number(req.params.index);
  if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(index)||index<0||index>4)return res.status(400).end();
  const result=await pool.query('SELECT f.midias,f.candidato_id,u.perfil_publico FROM formacoes_academicas f JOIN usuarios u ON u.id=f.candidato_id WHERE f.id=$1',[id]);
  if(!result.rowCount)return res.status(404).end();
  const row=result.rows[0], user=req.session.user;
  if(Number(user.id)!==Number(row.candidato_id)&&!(user.tipo==='empresa'&&row.perfil_publico))return res.status(403).end();
  const item=(row.midias||[])[index];
  if(!item?.storage_key||!s3)return res.status(404).end();
  const object=await s3.send(new GetObjectCommand({Bucket:storageBucket,Key:item.storage_key}));
  res.set({'Content-Type':item.tipo||'application/octet-stream','Content-Disposition':'inline; filename="'+encodeURIComponent(clean(item.nome,255)||'midia')+'"','Cache-Control':'private, no-store'});
  if(object.Body&&typeof object.Body.pipe==='function')return object.Body.pipe(res);
  if(object.Body&&typeof object.Body.transformToByteArray==='function')return res.send(Buffer.from(await object.Body.transformToByteArray()));
  return res.status(502).end();
}));

app.put('/api/perfil/visibilidade-publica', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  if (typeof req.body.publico !== 'boolean') return res.status(400).json({ erro: 'Informe se o perfil deve ser público.' });
  const result = await pool.query('UPDATE usuarios SET perfil_publico=$1 WHERE id=$2 AND tipo=\'candidato\' RETURNING perfil_publico', [req.body.publico, req.session.user.id]);
  if (!result.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado.' });
  res.json({ sucesso: true, perfil_publico: result.rows[0].perfil_publico });
}));

app.put('/api/perfil/visibilidade-foto', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const visibility = clean(req.body.visibilidade, 20);
  if (!['usuarios', 'todos'].includes(visibility)) {
    return res.status(409).json({ erro: 'As opções de conexões estarão disponíveis quando o sistema de conexões for implementado. Escolha Todos ou Todos os usuários.' });
  }
  await pool.query("UPDATE usuarios SET visibilidade_foto=$1 WHERE id=$2 AND tipo='candidato'", [visibility, req.session.user.id]);
  res.json({ sucesso: true, visibilidade: visibility });
}));

app.put('/api/perfil/imagem', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const field = req.body.campo;
  const image = req.body.imagem;
  if (!['foto_perfil', 'banner_perfil'].includes(field)) {
    return res.status(400).json({ erro: 'Tipo de imagem inválido.' });
  }
  const supportedCompanyImage = typeof image === 'string' && (
    image.startsWith('data:image/png;base64,') ||
    image.startsWith('data:image/jpeg;base64,') ||
    image.startsWith('data:image/webp;base64,')
  );
  if (image !== null && (!supportedCompanyImage || image.length > 1400000)) {
    return res.status(400).json({ erro: 'Use uma imagem PNG, JPG/JPEG ou WEBP de até 5 MB.' });
  }
  const column = field;
  const current = await pool.query("SELECT " + column + " FROM usuarios WHERE id=$1 AND tipo='candidato'", [req.session.user.id]);
  if (!current.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado.' });
  let newValue = null;
  let uploadedValue = null;
  if (image !== null) {
    uploadedValue = await uploadProfileImage(req.session.user.id, field, image);
    newValue = uploadedValue;
  }
  try {
    const result = await pool.query(
      "UPDATE usuarios SET " + column + "=$1 WHERE id=$2 AND tipo='candidato' RETURNING " + column,
      [newValue, req.session.user.id]
    );
    if (!result.rowCount) {
      await deleteStoredImage(uploadedValue);
      return res.status(404).json({ erro: 'Perfil não encontrado.' });
    }
    await deleteStoredImage(current.rows[0][column]);
    if (field === 'foto_perfil') {
      req.session.user.fotoPerfil = imageReference(req.session.user.id, field, result.rows[0][column]);
    }
    res.json({ sucesso: true });
  } catch (error) {
    await deleteStoredImage(uploadedValue);
    throw error;
  }
}));

app.get('/api/vagas', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const busca = clean(req.query.busca, 100);
  const cidade = clean(req.query.cidade, 100);
  const values = [];
  let where = "v.status='aberta'";
  if (busca) {
    values.push('%' + busca + '%');
    const p = '$' + values.length;
    where += ` AND (v.titulo ILIKE ${p} OR v.descricao ILIKE ${p} OR COALESCE(v.requisitos,'') ILIKE ${p})`;
  }
  if (cidade) {
    values.push('%' + cidade + '%');
    where += ' AND v.cidade ILIKE $' + values.length;
  }
  const result = await pool.query(
    `SELECT v.id,v.titulo,v.descricao,v.requisitos,v.tipo_contrato,v.modalidade,v.cidade,v.salario,v.criado_em,u.id AS empresa_id,u.nome_empresa,u.foto_perfil AS empresa_logo
     FROM vagas v JOIN usuarios u ON u.id=v.empresa_id WHERE ${where} AND u.conta_hibernada_em IS NULL ORDER BY v.criado_em DESC LIMIT 60`, values
  );
  for (const vaga of result.rows) {
    vaga.empresa_logo = imageReference(vaga.empresa_id, 'foto_perfil', vaga.empresa_logo);
  }
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  res.json({ vagas: result.rows });
}));

app.get('/api/vagas/:id', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const vagaId = Number(req.params.id);
  if (!Number.isSafeInteger(vagaId) || vagaId < 1) return res.status(400).json({ erro: 'Vaga inválida.' });
  const result = await pool.query(
    `SELECT v.id,v.titulo,v.descricao,v.requisitos,v.tipo_contrato,v.modalidade,v.cidade,v.salario,v.criado_em,
      u.id AS empresa_id,u.nome_empresa,u.cidade AS empresa_cidade,u.descricao AS empresa_descricao,
      u.foto_perfil AS empresa_logo,u.banner_perfil AS empresa_banner,
      u.empresa_site,u.empresa_setor,u.empresa_porte,v.perguntas_candidatura,
      (SELECT COUNT(*)::int FROM candidaturas c WHERE c.vaga_id=v.id) AS total_candidaturas
     FROM vagas v JOIN usuarios u ON u.id=v.empresa_id
     WHERE v.id=$1 AND v.status='aberta' AND u.tipo='empresa' AND u.conta_hibernada_em IS NULL`,
    [vagaId]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Esta vaga não foi encontrada ou não está mais disponível.' });
  const vaga = result.rows[0];
  vaga.empresa_logo = imageReference(vaga.empresa_id, 'foto_perfil', vaga.empresa_logo);
  vaga.empresa_banner = imageReference(vaga.empresa_id, 'banner_perfil', vaga.empresa_banner);
  const gallery = await pool.query(
    'SELECT id,criada_em FROM fotos_empresa WHERE empresa_id=$1 ORDER BY criada_em DESC LIMIT 4',
    [vaga.empresa_id]
  );
  vaga.empresa_fotos = gallery.rows.map(photo => ({
    id: photo.id,
    criada_em: photo.criada_em,
    url: '/api/imagens/empresa/' + vaga.empresa_id + '/' + photo.id
  }));
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  res.json({ vaga });
}));

app.get('/api/vagas/:id/minha-candidatura', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const vagaId = Number(req.params.id);
  if (!Number.isSafeInteger(vagaId) || vagaId < 1) return res.status(400).json({ erro: 'Vaga inválida.' });
  const result = await pool.query(
    `SELECT c.id,c.status,c.criada_em,c.nome_candidato,c.email_candidato,c.telefone_candidato,
      c.curriculo_nome,c.curriculo_url,(c.curriculo_storage_key IS NOT NULL) AS curriculo_privado,
      c.respostas,v.titulo AS vaga_titulo,v.cidade AS vaga_cidade,
      COALESCE(u.nome_empresa,u.nome_fantasia,u.nome) AS nome_empresa
     FROM candidaturas c
     JOIN vagas v ON v.id=c.vaga_id
     JOIN usuarios u ON u.id=v.empresa_id
     WHERE c.vaga_id=$1 AND c.candidato_id=$2
     LIMIT 1`,
    [vagaId, req.session.user.id]
  );
  if (!result.rowCount) return res.json({ jaCandidatou: false });
  res.set('Cache-Control', 'private, no-store');
  res.json({ jaCandidatou: true, candidatura: result.rows[0] });
}));

app.get('/api/empresa/perfil', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    `SELECT id,nome_empresa,nome_fantasia,razao_social,telefone,cidade,descricao,empresa_site,empresa_setor,empresa_porte,empresa_descricao_curta,
      foto_perfil,banner_perfil FROM usuarios WHERE id=$1 AND tipo='empresa'`,
    [req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Perfil empresarial não encontrado.' });
  const profile = result.rows[0];
  profile.foto_perfil = imageReference(req.session.user.id, 'foto_perfil', profile.foto_perfil);
  profile.banner_perfil = imageReference(req.session.user.id, 'banner_perfil', profile.banner_perfil);
  res.json({ perfil: profile });
}));

app.put('/api/empresa/perfil/visibilidade-foto', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const visibility = clean(req.body.visibilidade, 20);
  if (!['usuarios', 'todos'].includes(visibility)) {
    return res.status(409).json({ erro: 'As opções de conexões estarão disponíveis quando o sistema de conexões for implementado. Escolha Todos ou Todos os usuários.' });
  }
  const result = await pool.query(
    "UPDATE usuarios SET visibilidade_foto=$1 WHERE id=$2 AND tipo='empresa' RETURNING visibilidade_foto",
    [visibility, req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Perfil empresarial não encontrado.' });
  res.json({ sucesso: true, visibilidade: result.rows[0].visibilidade_foto });
}));

app.put('/api/empresa/perfil', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const fields = {
    nome_empresa: clean(req.body.nome_empresa, 160),
    cidade: clean(req.body.cidade, 100),
    telefone: clean(req.body.telefone, 30),
    descricao: clean(req.body.descricao, 4000),
    empresa_site: clean(req.body.empresa_site, 300),
    empresa_setor: clean(req.body.empresa_setor, 100),
    empresa_porte: clean(req.body.empresa_porte, 50),
    empresa_descricao_curta: clean(req.body.empresa_descricao_curta, 240)
  };
  if (fields.nome_empresa.length < 2) return res.status(400).json({ erro: 'Informe o nome da empresa.' });
  if (fields.cidade.length < 2) return res.status(400).json({ erro: 'Informe a cidade da empresa.' });
  if (fields.empresa_site && !/^https:\/\//i.test(fields.empresa_site)) {
    return res.status(400).json({ erro: 'O site deve começar com https://.' });
  }
  const result = await pool.query(
    `UPDATE usuarios SET nome_empresa=$1,cidade=$2,telefone=$3,descricao=$4,
      empresa_site=$5,empresa_setor=$6,empresa_porte=$7,empresa_descricao_curta=$8
     WHERE id=$9 AND tipo='empresa'
     RETURNING nome_empresa,cidade,telefone,descricao,empresa_site,empresa_setor,empresa_porte,empresa_descricao_curta`,
    [fields.nome_empresa,fields.cidade,fields.telefone || null,fields.descricao || null,
      fields.empresa_site || null,fields.empresa_setor || null,fields.empresa_porte || null,fields.empresa_descricao_curta || null,req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Perfil empresarial não encontrado.' });
  req.session.user.nomeEmpresa = fields.nome_empresa;
  req.session.user.cidade = fields.cidade;
  req.session.user.telefone = fields.telefone || null;
  res.json({ sucesso: true, perfil: result.rows[0] });
}));

app.put('/api/empresa/perfil/imagem', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const field = req.body.campo;
  const image = req.body.imagem;
  if (!['foto_perfil','banner_perfil'].includes(field)) return res.status(400).json({ erro: 'Tipo de imagem inválido.' });
  if (image !== null && typeof image !== 'string') {
    return res.status(400).json({ erro: 'A imagem enviada é inválida.' });
  }
  const current = await pool.query('SELECT ' + field + ' FROM usuarios WHERE id=$1 AND tipo=\'empresa\'', [req.session.user.id]);
  if (!current.rowCount) return res.status(404).json({ erro: 'Perfil empresarial não encontrado.' });
  let uploadedValue = null;
  const newValue = image === null ? null : (uploadedValue = await uploadCompanyProfileImage(req.session.user.id, field, image));
  try {
    const result = await pool.query(
      'UPDATE usuarios SET ' + field + '=$1 WHERE id=$2 AND tipo=\'empresa\' RETURNING ' + field,
      [newValue,req.session.user.id]
    );
    if (!result.rowCount) {
      await deleteStoredImage(uploadedValue);
      return res.status(404).json({ erro: 'Perfil empresarial não encontrado.' });
    }
    await deleteStoredImage(current.rows[0][field]);
    const imageUrl = imageReference(req.session.user.id, field, result.rows[0][field]);
    if (field === 'foto_perfil') req.session.user.fotoPerfil = imageUrl;
    res.json({ sucesso: true, imagem: imageUrl });
  } catch (error) {
    await deleteStoredImage(uploadedValue);
    throw error;
  }
}));

app.get('/api/empresa/fotos', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query('SELECT id,criada_em FROM fotos_empresa WHERE empresa_id=$1 ORDER BY criada_em DESC', [req.session.user.id]);
  res.json({ fotos: result.rows.map(photo => ({ ...photo, url: '/api/imagens/empresa/' + req.session.user.id + '/' + photo.id })) });
}));
app.post('/api/empresa/fotos', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const image = req.body.imagem;
  if (typeof image !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 1400000) return res.status(400).json({ erro: 'Imagem inválida ou muito grande.' });
  const count = await pool.query('SELECT COUNT(*)::int AS total FROM fotos_empresa WHERE empresa_id=$1', [req.session.user.id]);
  if (count.rows[0].total >= 4) return res.status(400).json({ erro: 'Cada empresa pode publicar no máximo 4 fotos.' });
  const stored = await uploadProfileImage(req.session.user.id, 'galeria-' + crypto.randomUUID(), image);
  try {
    const result = await pool.query('INSERT INTO fotos_empresa (empresa_id,imagem) VALUES ($1,$2) RETURNING id,criada_em', [req.session.user.id, stored]);
    res.status(201).json({ sucesso: true, foto: { ...result.rows[0], url: '/api/imagens/empresa/' + req.session.user.id + '/' + result.rows[0].id } });
  } catch (error) { await deleteStoredImage(stored); throw error; }
}));
app.delete('/api/empresa/fotos/:id', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query('DELETE FROM fotos_empresa WHERE id=$1 AND empresa_id=$2 RETURNING imagem', [req.params.id, req.session.user.id]);
  if (!result.rowCount) return res.status(404).json({ erro: 'Foto não encontrada.' });
  await deleteStoredImage(result.rows[0].imagem);
  res.json({ sucesso: true });
}));
app.get('/api/empresas/:id', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const companyId = Number(req.params.id);
  if (!Number.isSafeInteger(companyId) || companyId < 1) return res.status(400).json({ erro: 'Empresa inválida.' });
  const result = await pool.query(
    `SELECT u.id,u.nome_empresa,u.nome_fantasia,u.cidade,u.descricao,u.empresa_site,u.empresa_setor,
      u.empresa_porte,u.empresa_descricao_curta,u.foto_perfil,u.banner_perfil,u.criado_em,
      (SELECT COUNT(*)::int FROM vagas v WHERE v.empresa_id=u.id AND v.status='aberta') AS vagas_abertas,
      (SELECT COUNT(*)::int FROM candidaturas c JOIN vagas v ON v.id=c.vaga_id WHERE v.empresa_id=u.id) AS total_candidaturas,
      (SELECT COUNT(*)::int FROM empresas_seguidoras es WHERE es.empresa_id=u.id) AS total_seguidores,
      EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.empresa_id=u.id AND es.usuario_id=$2) AS seguindo
     FROM usuarios u WHERE u.id=$1 AND u.tipo='empresa' AND u.conta_hibernada_em IS NULL`,
    [companyId, req.session.user?.id || null]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Empresa não encontrada.' });
  const profile = result.rows[0];
  const [jobs, gallery] = await Promise.all([
    pool.query(
      `SELECT id,titulo,descricao,requisitos,cidade,modalidade,tipo_contrato,salario,criado_em
       FROM vagas WHERE empresa_id=$1 AND status='aberta' ORDER BY criado_em DESC`,
      [companyId]
    ),
    pool.query('SELECT id,criada_em FROM fotos_empresa WHERE empresa_id=$1 ORDER BY criada_em DESC LIMIT 4', [profile.id])
  ]);
  profile.foto_perfil = imageReference(profile.id, 'foto_perfil', profile.foto_perfil);
  profile.banner_perfil = imageReference(profile.id, 'banner_perfil', profile.banner_perfil);
  profile.fotos = gallery.rows.map(photo => ({ id: photo.id, criada_em: photo.criada_em, url: '/api/imagens/empresa/' + profile.id + '/' + photo.id }));
  res.json({ empresa: profile, vagas: jobs.rows });
}));


app.post('/api/pesquisas/registrar', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const termo = clean(req.body?.termo, 100).replace(/\s+/g, ' ');
  if (!termo || termo.length < 2) return res.status(400).json({ erro: 'Informe um termo de pesquisa válido.' });
  const normalized = termo.toLocaleLowerCase('pt-BR');
  await pool.query(
    `INSERT INTO pesquisas_populares (termo_normalizado, termo_exibicao, total_pesquisas, atualizado_em)
     VALUES ($1, $2, 1, NOW())
     ON CONFLICT (termo_normalizado) DO UPDATE
       SET total_pesquisas = pesquisas_populares.total_pesquisas + 1,
           atualizado_em = NOW()`,
    [normalized, termo]
  );
  res.json({ sucesso: true });
}));

app.get('/api/pesquisas/populares', asyncRoute(async (_req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    `SELECT termo_exibicao FROM pesquisas_populares
     ORDER BY total_pesquisas DESC, atualizado_em DESC, termo_normalizado ASC
     LIMIT 3`
  );
  res.json({ pesquisas: result.rows.map(row => row.termo_exibicao) });
}));

app.get('/api/pesquisar', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const query = clean(req.query.q, 100);
  const type = ['todos', 'pessoas', 'empresas'].includes(req.query.tipo) ? req.query.tipo : 'todos';
  const term = '%' + query + '%';
  const results = { pessoas: [], empresas: [], pessoas_relacionadas: [] };

  if (type !== 'empresas') {
    const people = await pool.query(
      `SELECT id,nome,cidade,titulo_profissional,resumo_profissional,competencias,foto_perfil,visibilidade_foto
       FROM usuarios
       WHERE tipo='candidato' AND perfil_publico=TRUE AND conta_hibernada_em IS NULL
         AND ($1='' OR nome ILIKE $2 OR COALESCE(titulo_profissional,'') ILIKE $2 OR COALESCE(cidade,'') ILIKE $2)
       ORDER BY nome LIMIT 40`,
      [query, term]
    );
    results.pessoas = people.rows.map(person => ({
      id: person.id, nome: person.nome, cidade: person.cidade,
      titulo_profissional: person.titulo_profissional,
      resumo_profissional: person.resumo_profissional,
      competencias: person.competencias,
      foto_perfil: person.visibilidade_foto === 'todos' || req.session.user
        ? imageReference(person.id, 'foto_perfil', person.foto_perfil) : null
    }));

    // Se não houver correspondência direta, sugere somente candidatos com perfil público
    // que compartilhem termos relevantes com a pesquisa.
    if (!results.pessoas.length && query.trim().length >= 3) {
      const related = await pool.query(
        `SELECT id,nome,cidade,titulo_profissional,resumo_profissional,competencias,foto_perfil,visibilidade_foto
         FROM usuarios u
         WHERE tipo='candidato' AND perfil_publico=TRUE AND conta_hibernada_em IS NULL
           AND EXISTS (
             SELECT 1 FROM regexp_split_to_table($1, '\\s+') AS tokens(termo)
             WHERE length(termo) >= 3
               AND (u.nome ILIKE '%' || termo || '%'
                 OR COALESCE(u.titulo_profissional,'') ILIKE '%' || termo || '%'
                 OR COALESCE(u.cidade,'') ILIKE '%' || termo || '%'
                 OR COALESCE(u.competencias::text,'') ILIKE '%' || termo || '%')
           )
         ORDER BY nome LIMIT 8`,
        [query]
      );
      results.pessoas_relacionadas = related.rows.map(person => ({
        id: person.id, nome: person.nome, cidade: person.cidade,
        titulo_profissional: person.titulo_profissional,
        resumo_profissional: person.resumo_profissional,
        competencias: person.competencias,
        foto_perfil: person.visibilidade_foto === 'todos' || req.session.user
          ? imageReference(person.id, 'foto_perfil', person.foto_perfil) : null
      }));
    }
  }

  if (type !== 'pessoas') {
    const companies = await pool.query(
      `SELECT u.id,COALESCE(NULLIF(u.nome_empresa,''),NULLIF(u.nome_fantasia,''),u.nome) AS nome,
        u.cidade,u.empresa_setor,u.empresa_descricao_curta,u.foto_perfil,
        (SELECT COUNT(*)::int FROM empresas_seguidoras es WHERE es.empresa_id=u.id) AS total_seguidores,
        (SELECT COUNT(*)::int FROM vagas v WHERE v.empresa_id=u.id AND v.status='aberta') AS vagas_abertas,
        EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.empresa_id=u.id AND es.usuario_id=$3) AS seguindo
       FROM usuarios u WHERE u.tipo='empresa' AND u.conta_hibernada_em IS NULL
         AND ($1='' OR COALESCE(u.nome_empresa,'') ILIKE $2 OR COALESCE(u.nome_fantasia,'') ILIKE $2
           OR COALESCE(u.empresa_setor,'') ILIKE $2 OR COALESCE(u.cidade,'') ILIKE $2)
       ORDER BY nome LIMIT 40`,
      [query, term, req.session.user?.tipo === 'candidato' ? req.session.user.id : null]
    );
    results.empresas = companies.rows.map(company => ({
      ...company, foto_perfil: imageReference(company.id, 'foto_perfil', company.foto_perfil)
    }));
  }
  res.json(results);
}));

app.get('/api/candidatos/:id/publico', asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const candidateId = Number(req.params.id);
  if (!Number.isSafeInteger(candidateId) || candidateId < 1) return res.status(400).json({ erro: 'Perfil inválido.' });
  const visibility = await pool.query(
    "SELECT perfil_publico,conta_hibernada_em FROM usuarios WHERE id=$1 AND tipo='candidato'",
    [candidateId]
  );
  if (!visibility.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado.' });
  if (visibility.rows[0].conta_hibernada_em || !visibility.rows[0].perfil_publico) {
    return res.status(403).json({
      codigo: 'PERFIL_PRIVADO',
      erro: 'Este perfil é privado. O usuário não autorizou a exibição do perfil nas pesquisas e para visitantes.'
    });
  }
  const result = await pool.query(
    `SELECT id,nome,cidade,titulo_profissional,resumo_profissional,objetivo_profissional,
      tipo_oportunidade,modalidade_preferida,experiencias,formacao,competencias,
      curriculo_url,foto_perfil,banner_perfil,visibilidade_foto,
      (SELECT COUNT(*)::int FROM empresas_seguidoras es WHERE es.empresa_id=usuarios.id) AS total_seguidores,
      EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.empresa_id=usuarios.id AND es.usuario_id=$2) AS seguindo
     FROM usuarios WHERE id=$1 AND tipo='candidato' AND perfil_publico=TRUE`,
    [candidateId, req.session.user?.id || null]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado.' });
  const profile = result.rows[0];
  const education = await pool.query(
    `SELECT id,instituicao,diploma,curso,area_estudo,mes_inicio,ano_inicio,mes_fim,ano_fim,
       em_andamento,nota,atividades,descricao,competencias
     FROM formacoes_academicas
     WHERE candidato_id=$1
     ORDER BY ano_inicio DESC,mes_inicio DESC,criada_em DESC`,
    [candidateId]
  );
  profile.formacoes_academicas = education.rows;
  profile.foto_perfil = profile.visibilidade_foto === 'todos' || req.session.user
    ? imageReference(profile.id, 'foto_perfil', profile.foto_perfil) : null;
  profile.banner_perfil = imageReference(profile.id, 'banner_perfil', profile.banner_perfil);
  delete profile.visibilidade_foto;
  res.json({ perfil: profile });
}));

app.post('/api/perfis/:id/seguir', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const targetId = Number(req.params.id);
  const follower = req.session.user;
  if (!Number.isSafeInteger(targetId) || targetId < 1) return res.status(400).json({ erro: 'Perfil inválido.' });
  if (!['candidato', 'empresa'].includes(follower.tipo)) return res.status(403).json({ erro: 'Somente candidatos e empresas podem seguir perfis.' });
  if (follower.tipo === 'empresa' && !follower.emailVerificado) return res.status(403).json({ erro: 'Confirme o e-mail da empresa para continuar.' });
  if (targetId === Number(follower.id)) return res.status(400).json({ erro: 'Você não pode seguir sua própria conta.' });
  const target = await pool.query(
    "SELECT id,tipo FROM usuarios WHERE id=$1 AND (tipo='empresa' OR (tipo='candidato' AND perfil_publico=TRUE))",
    [targetId]
  );
  if (!target.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado ou indisponível.' });
  await pool.query(
    'INSERT INTO empresas_seguidoras (usuario_id,empresa_id) VALUES ($1,$2) ON CONFLICT (usuario_id,empresa_id) DO NOTHING',
    [follower.id, targetId]
  );
  const count = await pool.query('SELECT COUNT(*)::int AS total FROM empresas_seguidoras WHERE empresa_id=$1', [targetId]);
  res.json({ sucesso: true, seguindo: true, total_seguidores: count.rows[0].total });
}));

app.delete('/api/perfis/:id/seguir', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const targetId = Number(req.params.id);
  const follower = req.session.user;
  if (!Number.isSafeInteger(targetId) || targetId < 1) return res.status(400).json({ erro: 'Perfil inválido.' });
  if (!['candidato', 'empresa'].includes(follower.tipo)) return res.status(403).json({ erro: 'Somente candidatos e empresas podem deixar de seguir perfis.' });
  if (follower.tipo === 'empresa' && !follower.emailVerificado) return res.status(403).json({ erro: 'Confirme o e-mail da empresa para continuar.' });
  if (targetId === Number(follower.id)) return res.status(400).json({ erro: 'Operação inválida.' });
  const target = await pool.query(
    "SELECT id FROM usuarios WHERE id=$1 AND (tipo='empresa' OR (tipo='candidato' AND perfil_publico=TRUE))",
    [targetId]
  );
  if (!target.rowCount) return res.status(404).json({ erro: 'Perfil não encontrado ou indisponível.' });
  await pool.query('DELETE FROM empresas_seguidoras WHERE usuario_id=$1 AND empresa_id=$2', [follower.id, targetId]);
  const count = await pool.query('SELECT COUNT(*)::int AS total FROM empresas_seguidoras WHERE empresa_id=$1', [targetId]);
  res.json({ sucesso: true, seguindo: false, total_seguidores: count.rows[0].total });
}));

app.post('/api/empresas/:id/seguir', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const companyId = Number(req.params.id);
  if (!Number.isSafeInteger(companyId) || companyId < 1) return res.status(400).json({ erro: 'Empresa inválida.' });
  if (companyId === Number(req.session.user.id)) return res.status(400).json({ erro: 'Você não pode seguir sua própria conta.' });
  const company = await pool.query("SELECT id FROM usuarios WHERE id=$1 AND tipo='empresa'", [companyId]);
  if (!company.rowCount) return res.status(404).json({ erro: 'Empresa não encontrada.' });
  await pool.query('INSERT INTO empresas_seguidoras (usuario_id,empresa_id) VALUES ($1,$2) ON CONFLICT (usuario_id,empresa_id) DO NOTHING', [req.session.user.id, companyId]);
  const count = await pool.query('SELECT COUNT(*)::int AS total FROM empresas_seguidoras WHERE empresa_id=$1', [companyId]);
  res.json({ sucesso: true, seguindo: true, total_seguidores: count.rows[0].total });
}));

app.delete('/api/empresas/:id/seguir', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const companyId = Number(req.params.id);
  if (!Number.isSafeInteger(companyId) || companyId < 1) return res.status(400).json({ erro: 'Empresa inválida.' });
  const company = await pool.query("SELECT id FROM usuarios WHERE id=$1 AND tipo='empresa'", [companyId]);
  if (!company.rowCount) return res.status(404).json({ erro: 'Empresa não encontrada.' });
  await pool.query('DELETE FROM empresas_seguidoras WHERE usuario_id=$1 AND empresa_id=$2', [req.session.user.id, companyId]);
  const count = await pool.query('SELECT COUNT(*)::int AS total FROM empresas_seguidoras WHERE empresa_id=$1', [companyId]);
  res.json({ sucesso: true, seguindo: false, total_seguidores: count.rows[0].total });
}));

app.get('/api/sugestoes-candidato', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const currentId = Number(req.session.user.id);
  const profileResult = await pool.query("SELECT titulo_profissional,competencias FROM usuarios WHERE id=$1 AND tipo='candidato'", [currentId]);
  const profile = profileResult.rows[0] || {};
  const title = String(profile.titulo_profissional || '').trim();
  const skills = String(profile.competencias || '').trim();
  const people = await pool.query(
    `SELECT u.id,u.nome,u.cidade,u.titulo_profissional,u.foto_perfil,u.visibilidade_foto,
      EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.usuario_id=$1 AND es.empresa_id=u.id) AS seguindo
     FROM usuarios u
     WHERE u.tipo='candidato' AND u.perfil_publico=TRUE AND u.id<>$1
     ORDER BY CASE WHEN $2<>'' AND COALESCE(u.titulo_profissional,'') ILIKE '%' || $2 || '%' THEN 0
                   WHEN $3<>'' AND COALESCE(u.competencias,'') ILIKE '%' || $3 || '%' THEN 1 ELSE 2 END,
       u.nome LIMIT 12`,
    [currentId, title, skills.slice(0, 80)]
  );
  const companies = await pool.query(
    `SELECT u.id,COALESCE(NULLIF(u.nome_empresa,''),NULLIF(u.nome_fantasia,''),u.nome) AS nome,
      u.cidade,u.empresa_setor,u.empresa_descricao_curta,u.foto_perfil,
      (SELECT COUNT(*)::int FROM empresas_seguidoras es2 WHERE es2.empresa_id=u.id) AS total_seguidores,
      EXISTS(SELECT 1 FROM empresas_seguidoras es WHERE es.usuario_id=$1 AND es.empresa_id=u.id) AS seguindo
     FROM usuarios u WHERE u.tipo='empresa' AND u.id<>$1
     ORDER BY CASE WHEN $2<>'' AND COALESCE(u.empresa_setor,'') ILIKE '%' || $2 || '%' THEN 0 ELSE 1 END,
       total_seguidores DESC, nome LIMIT 6`,
    [currentId, title]
  );
  res.json({
    pessoas: people.rows.map(person => ({ ...person, foto_perfil: person.visibilidade_foto === 'todos' || req.session.user
      ? imageReference(person.id, 'foto_perfil', person.foto_perfil) : null })),
    empresas: companies.rows.map(company => ({ ...company, foto_perfil: imageReference(company.id, 'foto_perfil', company.foto_perfil) }))
  });
}));

app.get('/api/empresas-seguidas', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    "SELECT u.id,u.nome_empresa,u.nome_fantasia,u.cidade,u.empresa_setor,u.empresa_descricao_curta,u.foto_perfil,es.data_seguimento," +
    "(SELECT COUNT(*)::int FROM empresas_seguidoras es2 WHERE es2.empresa_id=u.id) AS total_seguidores," +
    "(SELECT COUNT(*)::int FROM vagas v WHERE v.empresa_id=u.id AND v.status='aberta') AS vagas_abertas " +
    "FROM empresas_seguidoras es JOIN usuarios u ON u.id=es.empresa_id AND u.tipo='empresa' AND u.conta_hibernada_em IS NULL " +
    "WHERE es.usuario_id=$1 ORDER BY es.data_seguimento DESC",
    [req.session.user.id]
  );
  res.json({ empresas: result.rows.map(company => ({ ...company, foto_perfil: imageReference(company.id, 'foto_perfil', company.foto_perfil) })) });
}));
app.get('/api/notificacoes-empresas', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    'SELECT n.id,n.tipo,n.lida_em,n.criada_em,v.id AS vaga_id,v.titulo AS vaga_titulo,u.id AS empresa_id,u.nome_empresa,u.nome_fantasia ' +
    'FROM notificacoes_empresas n JOIN usuarios u ON u.id=n.empresa_id JOIN vagas v ON v.id=n.vaga_id ' +
    'WHERE n.usuario_id=$1 ORDER BY n.criada_em DESC LIMIT 30',
    [req.session.user.id]
  );
  res.json({ notificacoes: result.rows });
}));

app.patch('/api/notificacoes-empresas/:id/lida', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const notificationId = Number(req.params.id);
  if (!Number.isSafeInteger(notificationId) || notificationId < 1) return res.status(400).json({ erro: 'Notificação inválida.' });
  const result = await pool.query('UPDATE notificacoes_empresas SET lida_em=COALESCE(lida_em,NOW()) WHERE id=$1 AND usuario_id=$2 RETURNING id,lida_em', [notificationId, req.session.user.id]);
  if (!result.rowCount) return res.status(404).json({ erro: 'Notificação não encontrada.' });
  res.json({ sucesso: true, notificacao: result.rows[0] });
}));
app.post('/api/vagas', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const vaga = Vaga.fromRequest(req.body);
  const perguntasEnviadas = Array.isArray(req.body.perguntasCandidatura) ? req.body.perguntasCandidatura : [];
  if (perguntasEnviadas.length > 5) return res.status(400).json({ erro: 'Você pode adicionar no máximo 5 perguntas.' });
  const perguntasCandidatura = perguntasEnviadas.map(normalizeJobQuestion).filter(Boolean);
  const erroValidacao = vaga.validarCadastro();
  if (erroValidacao) return res.status(400).json({ erro: erroValidacao });
  if (perguntasCandidatura.some(question => !question.title)) return res.status(400).json({ erro: 'Escreva o texto de todas as perguntas.' });
  for (const question of perguntasCandidatura) {
    if (['multiple_choice','checkboxes','dropdown'].includes(question.type) && question.options.length < 2) {
      return res.status(400).json({ erro: 'Adicione pelo menos duas opções nas perguntas de seleção.' });
    }
    if (['multiple_choice_grid','checkbox_grid'].includes(question.type) && (!question.rows.length || !question.columns.length)) {
      return res.status(400).json({ erro: 'As perguntas em grade precisam ter linhas e colunas.' });
    }
    if (question.type === 'linear_scale' && (question.scaleMin < 0 || question.scaleMax > 10 || question.scaleMax <= question.scaleMin)) {
      return res.status(400).json({ erro: 'Confira os limites da escala linear.' });
    }
  }
  const client = await pool.connect();
  let createdJob;
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO vagas (empresa_id,titulo,descricao,requisitos,tipo_contrato,modalidade,cidade,salario,perguntas_candidatura)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [...vaga.paraInsercao(req.session.user.id), JSON.stringify(perguntasCandidatura)]
    );
    createdJob = result.rows[0];
    await client.query(
      "INSERT INTO notificacoes_empresas (usuario_id,empresa_id,vaga_id,tipo) SELECT usuario_id,$1,$2,'nova_vaga' FROM empresas_seguidoras WHERE empresa_id=$1 ON CONFLICT (usuario_id,vaga_id,tipo) DO NOTHING",
      [req.session.user.id, createdJob.id]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json({ sucesso: true, vaga: createdJob });
}));
app.post('/api/empresa/apresentacao-vaga-vista', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  await pool.query(
    `INSERT INTO empresa_onboarding (empresa_id, apresentacao_vaga_vista_em)
     VALUES ($1, NOW())
     ON CONFLICT (empresa_id) DO UPDATE
     SET apresentacao_vaga_vista_em = COALESCE(empresa_onboarding.apresentacao_vaga_vista_em, NOW())`,
    [req.session.user.id]
  );
  res.json({ sucesso: true });
}));

app.get('/api/painel/empresa', role('empresa'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const vagas = await pool.query('SELECT * FROM vagas WHERE empresa_id=$1 ORDER BY criado_em DESC', [req.session.user.id]);
  const candidaturas = await pool.query(
    `SELECT c.id,c.status,c.criada_em,c.mensagem,c.curriculo_storage_key,c.curriculo_nome,c.curriculo_url,c.respostas,
      COALESCE(c.nome_candidato,u.nome) candidato_nome,COALESCE(c.email_candidato,u.email) candidato_email,COALESCE(c.telefone_candidato,u.telefone) telefone,
      v.id vaga_id,v.titulo vaga_titulo FROM candidaturas c
      JOIN usuarios u ON u.id=c.candidato_id JOIN vagas v ON v.id=c.vaga_id
      WHERE v.empresa_id=$1 ORDER BY c.criada_em DESC`, [req.session.user.id]
  );
  const onboarding = await pool.query(
    'SELECT apresentacao_vaga_vista_em IS NOT NULL AS apresentacao_vaga_vista FROM empresa_onboarding WHERE empresa_id=$1',
    [req.session.user.id]
  );
  res.json({
    vagas: vagas.rows,
    candidaturas: candidaturas.rows,
    apresentacaoVagaVista: Boolean(onboarding.rows[0]?.apresentacao_vaga_vista)
  });
}));

app.get('/api/painel/candidato', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    `SELECT c.id,c.status,c.criada_em,c.mensagem,c.curriculo_nome,c.curriculo_url,c.respostas,
      v.id vaga_id,v.titulo,v.cidade,empresa.nome_empresa
     FROM candidaturas c
     JOIN vagas v ON v.id=c.vaga_id
     JOIN usuarios empresa ON empresa.id=v.empresa_id
     WHERE c.candidato_id=$1 ORDER BY c.criada_em DESC`, [req.session.user.id]
  );
  res.json({ candidaturas: result.rows });
}));

app.get('/api/vagas-salvas', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const result = await pool.query(
    `SELECT v.id,v.titulo,v.cidade,v.modalidade,v.tipo_contrato,v.salario,v.status,v.criado_em,
      sv.salva_em,u.id AS empresa_id,u.nome_empresa,u.foto_perfil AS empresa_logo
     FROM vagas_salvas sv
     JOIN vagas v ON v.id=sv.vaga_id
     JOIN usuarios u ON u.id=v.empresa_id
     WHERE sv.candidato_id=$1
     ORDER BY sv.salva_em DESC`,
    [req.session.user.id]
  );
  for (const vaga of result.rows) {
    vaga.empresa_logo = imageReference(vaga.empresa_id, 'foto_perfil', vaga.empresa_logo);
  }
  res.json({ vagas: result.rows });
}));

app.post('/api/vagas-salvas/importar', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const ids = [...new Set((Array.isArray(req.body.ids) ? req.body.ids : [])
    .map(Number).filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 100);
  if (ids.length) {
    await pool.query(
      `INSERT INTO vagas_salvas (candidato_id,vaga_id)
       SELECT $1,v.id FROM vagas v WHERE v.id=ANY($2::bigint[])
       ON CONFLICT (candidato_id,vaga_id) DO NOTHING`,
      [req.session.user.id, ids]
    );
  }
  res.json({ sucesso: true });
}));

app.post('/api/vagas/:id/salvar', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const vagaId = Number(req.params.id);
  if (!Number.isSafeInteger(vagaId) || vagaId < 1) return res.status(400).json({ erro: 'Vaga inválida.' });
  const vaga = await pool.query('SELECT id FROM vagas WHERE id=$1', [vagaId]);
  if (!vaga.rowCount) return res.status(404).json({ erro: 'Esta vaga não foi encontrada.' });
  await pool.query(
    'INSERT INTO vagas_salvas (candidato_id,vaga_id) VALUES ($1,$2) ON CONFLICT (candidato_id,vaga_id) DO NOTHING',
    [req.session.user.id, vagaId]
  );
  res.status(201).json({ sucesso: true });
}));

app.delete('/api/vagas/:id/salvar', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const vagaId = Number(req.params.id);
  if (!Number.isSafeInteger(vagaId) || vagaId < 1) return res.status(400).json({ erro: 'Vaga inválida.' });
  await pool.query(
    'DELETE FROM vagas_salvas WHERE candidato_id=$1 AND vaga_id=$2',
    [req.session.user.id, vagaId]
  );
  res.json({ sucesso: true });
}));

app.post('/api/vagas/:id/candidatar', role('candidato'), asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const candidatura = Candidatura.fromRequest(req.params.id, req.body.mensagem);
  const erroValidacao = candidatura.validarNova();
  if (erroValidacao) return res.status(400).json({ erro: erroValidacao });
  const vagaResult = await pool.query(
    "SELECT id,perguntas_candidatura FROM vagas WHERE id=$1 AND status='aberta'",
    [candidatura.vagaId]
  );
  if (!vagaResult.rowCount) return res.status(404).json({ erro: 'Esta vaga não está mais disponível.' });
  const rawQuestions = Array.isArray(vagaResult.rows[0].perguntas_candidatura) ? vagaResult.rows[0].perguntas_candidatura : [];
  const questions = rawQuestions.map(normalizeJobQuestion).filter(Boolean);
  const submitted = Array.isArray(req.body.respostas) ? req.body.respostas : [];
  if (submitted.length !== questions.length) return res.status(400).json({ erro: 'Confira as respostas das perguntas da empresa.' });
  const answers = [];
  for (let index = 0; index < questions.length; index++) {
    const question = questions[index];
    const item = submitted[index] || {};
    if (clean(item.pergunta, 180) !== question.title || (item.id && clean(item.id, 40) !== question.id)) {
      return res.status(400).json({ erro: 'As perguntas desta vaga foram atualizadas. Atualize a página e tente novamente.' });
    }
    const value = item.resposta;
    const empty = value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length) || (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length);
    if (question.required && empty) return res.status(400).json({ erro: 'Responda às perguntas obrigatórias da empresa.' });
    let stored = value;
    if (empty) stored = '';
    else if (['short_text','paragraph'].includes(question.type)) {
      if (typeof value !== 'string' || clean(value, question.type === 'paragraph' ? 2000 : 300).length < 1) return res.status(400).json({ erro: 'Confira uma das respostas em texto.' });
      stored = clean(value, question.type === 'paragraph' ? 2000 : 300);
    } else if (['multiple_choice','dropdown'].includes(question.type)) {
      if (typeof value !== 'string' || !question.options.includes(value)) return res.status(400).json({ erro: 'Selecione uma opção válida.' });
      stored = value;
    } else if (question.type === 'checkboxes') {
      if (!Array.isArray(value) || value.some(option => !question.options.includes(option))) return res.status(400).json({ erro: 'Selecione opções válidas.' });
      stored = [...new Set(value)];
    } else if (question.type === 'linear_scale') {
      const number = Number(value);
      if (!Number.isInteger(number) || number < question.scaleMin || number > question.scaleMax) return res.status(400).json({ erro: 'Selecione um valor válido na escala.' });
      stored = number;
    } else if (question.type === 'rating') {
      const number = Number(value);
      if (!Number.isInteger(number) || number < 1 || number > 5) return res.status(400).json({ erro: 'Selecione uma classificação de 1 a 5.' });
      stored = number;
    } else if (question.type === 'multiple_choice_grid' || question.type === 'checkbox_grid') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return res.status(400).json({ erro: 'Confira as respostas da grade.' });
      const grid = {};
      for (const row of question.rows) {
        const selected = value[row];
        if (question.type === 'multiple_choice_grid') {
          if (selected && !question.columns.includes(selected)) return res.status(400).json({ erro: 'Selecione opções válidas na grade.' });
          if (selected) grid[row] = selected;
        } else {
          if (selected !== undefined && (!Array.isArray(selected) || selected.some(option => !question.columns.includes(option)))) return res.status(400).json({ erro: 'Selecione opções válidas na grade.' });
          grid[row] = [...new Set(selected || [])];
        }
      }
      if (question.required && question.rows.some(row => !grid[row] || (Array.isArray(grid[row]) && !grid[row].length))) return res.status(400).json({ erro: 'Preencha todas as linhas obrigatórias da grade.' });
      stored = grid;
    } else if (question.type === 'date') {
      if (typeof value !== 'string' || !isValidDateAnswer(value)) return res.status(400).json({ erro: 'Informe uma data válida.' });
      stored = value;
    } else if (question.type === 'time') {
      if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return res.status(400).json({ erro: 'Informe um horário válido.' });
      stored = value;
    } else if (question.type === 'file_upload') {
      if (!value || typeof value !== 'object' || typeof value.conteudo !== 'string' || !clean(value.nome, 255).toLowerCase().endsWith('.pdf')) {
        return res.status(400).json({ erro: 'Anexe um arquivo PDF válido.' });
      }
      const encoded = value.conteudo;
      if (!/^[A-Za-z0-9+/=]+$/.test(encoded) || encoded.length > 7_000_000) return res.status(400).json({ erro: 'O PDF ultrapassa o limite de 5 MB ou é inválido.' });
      const body = Buffer.from(encoded, 'base64');
      if (!body.length || body.length > 5 * 1024 * 1024 || body.subarray(0,5).toString('ascii') !== '%PDF-') return res.status(400).json({ erro: 'O arquivo enviado não é um PDF válido ou ultrapassa 5 MB.' });
      stored = { nome: clean(value.nome,255).replace(/[\\/\r\n"]/g,'_'), body };
    }
    answers.push({ id: question.id, pergunta: question.title, tipo: question.type, resposta: stored });
  }
  const nomeCandidato = clean(req.body.nome, 120);
  const emailCandidato = clean(req.body.email, 160).toLowerCase();
  const telefoneCandidato = normalizeBrazilPhone(req.body.telefone);
  if (nomeCandidato.length < 2 || !validEmail(emailCandidato)) return res.status(400).json({ erro: 'Confira seu nome e e-mail antes de continuar.' });
  if (!validBrazilPhone(telefoneCandidato)) return res.status(400).json({ erro: 'Informe um WhatsApp válido com DDD e número brasileiro.' });
  const resumeUrl = clean(req.body.curriculoUrl, 500);
  if (resumeUrl && !/^https:\/\//i.test(resumeUrl)) return res.status(400).json({ erro: 'O link do currículo precisa começar com HTTPS.' });
  let resumeKey = null;
  let resumeName = '';
  const uploadedKeys = [];
  const resume = req.body.curriculo;
  try {
    if (resume && typeof resume === 'object') {
      if (!s3) return res.status(503).json({ erro: 'O envio de currículo está indisponível no momento.' });
      const filename = clean(resume.nome, 255);
      const encoded = typeof resume.conteudo === 'string' ? resume.conteudo : '';
      if (!filename.toLowerCase().endsWith('.pdf') || !/^[A-Za-z0-9+/=]+$/.test(encoded) || encoded.length > 7_000_000) return res.status(400).json({ erro: 'Anexe um currículo em PDF de até 5 MB.' });
      const body = Buffer.from(encoded, 'base64');
      if (!body.length || body.length > 5 * 1024 * 1024 || body.subarray(0,5).toString('ascii') !== '%PDF-') return res.status(400).json({ erro: 'O arquivo enviado não é um PDF válido ou ultrapassa 5 MB.' });
      resumeKey = 'candidaturas/' + req.session.user.id + '/' + crypto.randomUUID() + '.pdf';
      resumeName = filename.replace(/[\\/\r\n"]/g, '_');
      await s3.send(new PutObjectCommand({ Bucket: storageBucket, Key: resumeKey, Body: body, ContentType: 'application/pdf', CacheControl: 'private, no-store' }));
      uploadedKeys.push(resumeKey);
    }
    for (let index = 0; index < answers.length; index++) {
      const answer = answers[index];
      if (answer.tipo !== 'file_upload' || !answer.resposta || typeof answer.resposta !== 'object' || !answer.resposta.body) continue;
      if (!s3) return res.status(503).json({ erro: 'O envio de arquivos está indisponível no momento.' });
      const key = 'candidaturas/' + req.session.user.id + '/respostas/' + crypto.randomUUID() + '.pdf';
      await s3.send(new PutObjectCommand({ Bucket: storageBucket, Key: key, Body: answer.resposta.body, ContentType: 'application/pdf', CacheControl: 'private, no-store' }));
      uploadedKeys.push(key);
      answer.resposta = { arquivo_nome: answer.resposta.nome, arquivo_storage_key: key };
    }
    await pool.query(
      `INSERT INTO candidaturas (vaga_id,candidato_id,mensagem,nome_candidato,email_candidato,telefone_candidato,curriculo_storage_key,curriculo_nome,curriculo_url,respostas)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [candidatura.vagaId, req.session.user.id, candidatura.mensagem || null, nomeCandidato, emailCandidato, telefoneCandidato || null, resumeKey, resumeName || null, resumeUrl || null, JSON.stringify(answers)]
    );
    res.status(201).json({ sucesso: true, mensagem: 'Candidatura enviada com sucesso.' });
  } catch (error) {
    if (s3) for (const key of uploadedKeys) await s3.send(new DeleteObjectCommand({ Bucket: storageBucket, Key: key })).catch(() => {});
    if (error.code === '23505') return res.status(409).json({ erro: 'Você já se candidatou a esta vaga.' });
    throw error;
  }
}));
app.get('/api/candidaturas/:id/curriculo', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ erro: 'Candidatura inválida.' });
  const result = await pool.query(
    `SELECT c.candidato_id,c.curriculo_storage_key,c.curriculo_nome,v.empresa_id
     FROM candidaturas c JOIN vagas v ON v.id=c.vaga_id WHERE c.id=$1`,
    [id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Currículo não encontrado.' });
  const application = result.rows[0];
  const user = req.session.user;
  if (Number(user.id) !== Number(application.candidato_id) &&
      !(user.tipo === 'empresa' && Number(user.id) === Number(application.empresa_id))) {
    return res.status(403).json({ erro: 'Você não tem permissão para acessar este currículo.' });
  }
  if (!application.curriculo_storage_key || !s3) return res.status(404).json({ erro: 'Esta candidatura não possui currículo anexado.' });
  const object = await s3.send(new GetObjectCommand({ Bucket: storageBucket, Key: application.curriculo_storage_key }));
  const filename = (application.curriculo_nome || 'curriculo.pdf').replace(/[\\/\r\n"]/g, '_');
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'attachment; filename="' + encodeURIComponent(filename) + '"',
    'Cache-Control': 'private, no-store'
  });
  object.Body.pipe(res);
}));

app.get('/api/candidaturas/:id/respostas-arquivos/:index', auth, asyncRoute(async (req, res) => {
  await profileSchemaReady;
  const id = Number(req.params.id);
  const index = Number(req.params.index);
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(index) || index < 0 || index > 4) return res.status(400).json({ erro: 'Arquivo inválido.' });
  const result = await pool.query(
    'SELECT c.candidato_id,c.respostas,v.empresa_id FROM candidaturas c JOIN vagas v ON v.id=c.vaga_id WHERE c.id=$1',
    [id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Arquivo não encontrado.' });
  const row = result.rows[0];
  const user = req.session.user;
  if (Number(user.id) !== Number(row.candidato_id) && !(user.tipo === 'empresa' && Number(user.id) === Number(row.empresa_id))) return res.status(403).json({ erro: 'Você não tem permissão para acessar este arquivo.' });
  const answer = Array.isArray(row.respostas) ? row.respostas[index] : null;
  const key = answer?.resposta?.arquivo_storage_key;
  if (!key || !s3) return res.status(404).json({ erro: 'Arquivo não encontrado.' });
  const object = await s3.send(new GetObjectCommand({ Bucket: storageBucket, Key: key }));
  const filename = clean(answer.resposta.arquivo_nome, 255).replace(/[\\/\r\n"]/g, '_') || 'resposta.pdf';
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="' + encodeURIComponent(filename) + '"', 'Cache-Control': 'private, no-store' });
  object.Body.pipe(res);
}));

app.patch('/api/candidaturas/:id/status', role('empresa'), asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const status = clean(req.body.status, 30);
  if (!Candidatura.idValido(id) || !Candidatura.statusValido(status)) {
    return res.status(400).json({ erro: 'Dados inválidos.' });
  }
  const result = await pool.query(
    'UPDATE candidaturas c SET status=$1 FROM vagas v WHERE c.id=$2 AND c.vaga_id=v.id AND v.empresa_id=$3 RETURNING c.id,c.status',
    [status,id,req.session.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ erro: 'Candidatura não encontrada.' });
  res.json({ sucesso: true, candidatura: result.rows[0] });
}));

app.patch('/api/vagas/:id/status', role('empresa'), asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const status = clean(req.body.status, 20);
  if (!Vaga.idValido(id) || !Vaga.statusValido(status)) return res.status(400).json({ erro: 'Dados inválidos.' });
  const result = await pool.query('UPDATE vagas SET status=$1 WHERE id=$2 AND empresa_id=$3 RETURNING id,status', [status,id,req.session.user.id]);
  if (!result.rowCount) return res.status(404).json({ erro: 'Vaga não encontrada.' });
  res.json({ sucesso: true, vaga: result.rows[0] });
}));

app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (!res.headersSent) res.status(500).json({ erro: 'Ocorreu um erro interno. Tente novamente.' });
});
app.listen(port, () => console.log(`ConectaTrabalho rodando na porta ${port}`));
