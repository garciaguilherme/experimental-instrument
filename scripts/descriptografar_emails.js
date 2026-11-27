// ==========================================================================
// SCRIPT LOCAL PARA DESCRIPTOGRAFAR E-MAILS COLETADOS (RSA-OAEP SHA-256)
// Uso:
//   node experimental-instrument/scripts/descriptografar_emails.js
//   node experimental-instrument/scripts/descriptografar_emails.js caminho/para/export.json
// ==========================================================================
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SHEETDB_URL = 'https://sheetdb.io/api/v1/0hz7t51f4ukq9';
const PRIVATE_KEY_PATH = path.join(__dirname, '..', 'dados', 'chave_privada_email.pem');

if (!fs.existsSync(PRIVATE_KEY_PATH)) {
  console.error(`Chave privada não encontrada em: ${PRIVATE_KEY_PATH}`);
  process.exit(1);
}

const privateKeyPem = fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');

function descriptografarValor(valor) {
  if (!valor || typeof valor !== 'string') return '';
  if (!valor.startsWith('ENC:v1:')) return valor; // já está em texto ou vazio

  const b64 = valor.slice('ENC:v1:'.length);
  const buffer = Buffer.from(b64, 'base64');
  const dec = crypto.privateDecrypt(
    {
      key: privateKeyPem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    },
    buffer
  );
  return dec.toString('utf8');
}

async function main() {
  const arquivoJson = process.argv[2];
  let registros = [];

  if (arquivoJson) {
    const conteudo = JSON.parse(fs.readFileSync(arquivoJson, 'utf8'));
    registros = Array.isArray(conteudo) ? conteudo : [conteudo];
  } else {
    const resp = await fetch(SHEETDB_URL);
    if (!resp.ok) {
      throw new Error(`Falha ao consultar SheetDB: HTTP ${resp.status}`);
    }
    registros = await resp.json();
  }

  const comEmail = registros
    .map(r => ({
      id_participante: r.id_participante || '—',
      instituicao: r.instituicao || '—',
      email: descriptografarValor(r.email || (r.respostas && r.respostas.emailFinal) || '')
    }))
    .filter(r => r.email);

  if (comEmail.length === 0) {
    console.log('Nenhum e-mail encontrado nos registros.');
    return;
  }

  console.table(comEmail);
}

main().catch(err => {
  console.error('Erro:', err.message);
  process.exit(1);
});
