#!/usr/bin/env node
/**
 * 调用 OpenAI 兼容的 gpt-image-2 接口生成门户主视觉/图标。
 * 用法：node scripts/generate-art.mjs <prompt> <outputPath> <size> [quality]
 * 凭据从环境变量 OPENAI_BASE_URL / OPENAI_API_KEY 读取，不打印、不落盘。
 */
import fs from 'node:fs';
import path from 'node:path';

const [prompt, outputPath, size = '1024x1024', quality = 'high'] = process.argv.slice(2);
if (!prompt || !outputPath) {
  console.error('用法：node scripts/generate-art.mjs <prompt> <outputPath> <size> [quality]');
  process.exit(1);
}
const baseUrl = (process.env.OPENAI_BASE_URL || '').replace(/\/$/, '');
const apiKey = process.env.OPENAI_API_KEY || '';
if (!baseUrl || !apiKey) {
  console.error('缺少 OPENAI_BASE_URL 或 OPENAI_API_KEY 环境变量');
  process.exit(1);
}

const res = await fetch(`${baseUrl}/responses`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'gpt-image-2', input: prompt, size, quality }),
});
if (!res.ok) {
  const text = await res.text();
  console.error(`图片生成请求失败：HTTP ${res.status} ${text.slice(0, 500)}`);
  process.exit(1);
}
const data = await res.json();
const item = (data.output || []).find((entry) => entry.type === 'image_generation_call' && entry.result);
if (!item) {
  console.error('响应中未找到 image_generation_call.result：', JSON.stringify(data).slice(0, 800));
  process.exit(1);
}
const buffer = Buffer.from(item.result, 'base64');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, buffer);
console.log(`已生成 ${outputPath}（${(buffer.length / 1024).toFixed(1)} KiB）`);
