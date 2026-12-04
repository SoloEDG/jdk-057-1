import type { Pointing } from "../../../shared/document";
export function drawSky(context: CanvasRenderingContext2D, pointing: Pointing) {
  context.fillStyle = "#101a30";
  context.fillRect(0, 0, 960, 390);
  context.strokeStyle = "#28354b";
  context.lineWidth = 1;
  for (let x = 0; x <= 960; x += 80) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, 390);
    context.stroke();
  }
  for (let y = 0; y <= 390; y += 65) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(960, y);
    context.stroke();
  }
  for (let star = 0; star < 210; star++) {
    const x = (star * 119.3 + 17) % 960;
    const y = (star * 71.17 + 37) % 390;
    context.fillStyle = star % 7 ? "#8f9daf" : "#dfdfb6";
    context.beginPath();
    context.arc(x, y, star % 7 ? 0.8 : 1.8, 0, Math.PI * 2);
    context.fill();
  }
  const x = (pointing.ra / 360) * 960;
  const y = ((90 - pointing.dec) / 180) * 390;
  context.strokeStyle = "#f4cf78";
  context.lineWidth = 1.7;
  context.beginPath();
  context.ellipse(x, y, 42, 27, 0, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.moveTo(x - 57, y);
  context.lineTo(x + 57, y);
  context.moveTo(x, y - 40);
  context.lineTo(x, y + 40);
  context.stroke();
  context.fillStyle = "#e4c584";
  context.font = "13px monospace";
  context.fillText(
    `RA ${pointing.ra.toFixed(1)}° / DEC ${pointing.dec.toFixed(1)}°`,
    Math.min(650, x + 50),
    Math.max(22, y - 18),
  );
}
