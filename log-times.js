#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const LOGS_DIR = path.join(__dirname, 'logs/parsed/json');
const GMT3_OFFSET_MS = 3 * 60 * 60 * 1000;
const HH_MM_SS_REGEX = /^([0-1]?[0-9]|2[0-3]):([0-5][0-9]):([0-5][0-9])$/;
const TIMESTART_REGEX = /"timeStart"\s*:\s*"([^"]+)"/;
const UPLOAD_LINKS_REGEX = /"uploadLinks"\s*:\s*\[\s*"([^"]+)"/;
const TAIL_BYTES = 2 * 1024 * 1024; // 2MB from end to find uploadLinks

const VALID_MAP_NAMES = [
  'Blue Alpine Borderlands',
  'Green Alpine Borderlands',
  'Red Desert Borderlands',
  'Eternal Battlegrounds',
  'Edge of the Mists',
];

const FIGHT_NAME_REGEX = /"fightName"\s*:\s*"Detailed WvW - ([^"]+)"/;

function parseInputTime(inputTime) {
  const match = inputTime.trim().match(HH_MM_SS_REGEX);
  if (!match) {
    console.error('Erro: parâmetro deve ser uma hora no formato HH:mm:ss (ex: 22:09:00)');
    process.exit(1);
  }
  return {
    hours: parseInt(match[1], 10),
    minutes: parseInt(match[2], 10),
    seconds: parseInt(match[3], 10),
  };
}

function extractTimeStartAndMap(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buffer = Buffer.alloc(1200);
  fs.readSync(fd, buffer, 0, 1200, 0);
  fs.closeSync(fd);
  const start = buffer.toString('utf8');

  const timeM = start.match(TIMESTART_REGEX);
  if (!timeM) return { timeStart: null, mapName: '' };
  const str = timeM[1].replace(/\\u002B/g, '+');
  const date = new Date(str);
  if (isNaN(date.getTime())) return { timeStart: null, mapName: '' };

  let mapName = '';
  const mapM = start.match(FIGHT_NAME_REGEX);
  if (mapM && VALID_MAP_NAMES.includes(mapM[1])) {
    mapName = mapM[1];
  }

  return { timeStart: date, mapName };
}

function extractFirstUploadLink(filePath) {
  const stat = fs.statSync(filePath);
  const start = Math.max(0, stat.size - TAIL_BYTES);
  const len = Math.min(TAIL_BYTES, stat.size);
  const fd = fs.openSync(filePath, 'r');
  const buffer = Buffer.alloc(len);
  fs.readSync(fd, buffer, 0, len, start);
  fs.closeSync(fd);
  const tail = buffer.toString('utf8');
  const m = tail.match(UPLOAD_LINKS_REGEX);
  return m ? m[1] : '';
}

function formatLogTime(diffMs) {
  const totalSeconds = Math.abs(Math.floor(diffMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  const sign = diffMs < 0 ? '-' : '';
  if (hours >= 1) {
    return `${sign}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${sign}${pad(minutes)}:${pad(seconds)}`;
}

function main() {
  const inputTimeStr = process.argv[2];
  if (!inputTimeStr) {
    console.error('Uso: node log-times.js <HH:mm:ss>');
    console.error('Exemplo: node log-times.js 22:09:00');
    process.exit(1);
  }

  const { hours: inputHours, minutes: inputMinutes, seconds: inputSeconds } = parseInputTime(inputTimeStr);

  if (!fs.existsSync(LOGS_DIR)) {
    console.error('Pasta não encontrada:', LOGS_DIR);
    process.exit(1);
  }

  const files = fs.readdirSync(LOGS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const results = [];
  let refYear = null;
  let refMonth = null;
  let refDay = null;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const filePath = path.join(LOGS_DIR, file);
    const { timeStart, mapName } = extractTimeStartAndMap(filePath);

    if (!timeStart) {
      continue;
    }

    // Data do log em GMT-3 (subtrair 3h do UTC para obter horário local)
    const logDateGMT3 = new Date(timeStart.getTime() - GMT3_OFFSET_MS);
    if (refYear === null) {
      refYear = logDateGMT3.getUTCFullYear();
      refMonth = logDateGMT3.getUTCMonth();
      refDay = logDateGMT3.getUTCDate();
    }
    // inputTime é interpretado em GMT-3; converter para instante UTC
    const inputDateTimeUTC = new Date(
      Date.UTC(refYear, refMonth, refDay, inputHours, inputMinutes, inputSeconds, 0) + GMT3_OFFSET_MS
    );

    const diffMs = timeStart.getTime() - inputDateTimeUTC.getTime();
    if (diffMs < 0) continue;

    const logTimeStr = formatLogTime(diffMs);
    const uploadLink = extractFirstUploadLink(filePath);
    const fightNum = results.length + 1;
    const fightLabel = `Luta ${String(fightNum).padStart(2, '0')}`;
    results.push({ uploadLink, mapName, logTime: logTimeStr, label: fightLabel });
  }

  results.forEach(({ uploadLink, mapName, logTime, label }) => {
    const suffix = uploadLink
      ? (mapName ? `: ${mapName} - ${uploadLink}` : `: ${uploadLink}`)
      : (mapName ? `: ${mapName}` : '');
    console.log(`${logTime} - ${label}${suffix}`);
  });
}

main();
