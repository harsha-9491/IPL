import { FRANCHISE_BY_ID } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { SquadReportCard } from '@/engine/grader';
import { buildPlayingXI } from '@/engine/squadFit';
import type { AuctionState } from '@/engine/types';
import type { FranchiseId } from '@/lib/schemas/player';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function exportSquadPosterPng(
  state: AuctionState,
  teamId: FranchiseId,
  report: SquadReportCard,
): void {
  if (typeof document === 'undefined') return;
  const team = state.franchises[teamId];
  const meta = FRANCHISE_BY_ID[teamId];
  const xi = buildPlayingXI(team, state.playersById);

  const width = 1200;
  const height = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Stadium navy background + ambient radial spotlight
  ctx.fillStyle = '#060B19';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createRadialGradient(width / 2, 180, 40, width / 2, 260, 760);
  grad.addColorStop(0, meta.glowColor);
  grad.addColorStop(1, 'rgba(6, 11, 25, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer broadcast border
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 28);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header Banner
  drawRoundedRect(ctx, 64, 64, width - 128, 190, 22);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = meta.primaryColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Franchise Crest Pill
  drawRoundedRect(ctx, 96, 98, 130, 122, 20);
  ctx.fillStyle = meta.primaryColor;
  ctx.fill();
  ctx.fillStyle = '#060B19';
  ctx.font = '800 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(meta.shortName, 161, 174);

  // Title & Metadata
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 20px sans-serif';
  ctx.fillText(
    state.mode === 'IPL_2027'
      ? 'IPL 2027 MINI-AUCTION • OFFICIAL WAR ROOM XI'
      : 'ALL-STARS MEGA AUCTION • OFFICIAL WAR ROOM XI',
    254,
    122,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 48px sans-serif';
  ctx.fillText(meta.name.toUpperCase(), 254, 176);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px monospace';
  ctx.fillText(
    `SQUAD ${team.roster.length}/25  |  OVERSEAS ${team.overseasCount}/8  |  PURSE LEFT ${formatLakhs(team.purseLakhs)}`,
    254,
    218,
  );

  // Grade Badge
  drawRoundedRect(ctx, width - 220, 96, 126, 126, 22);
  ctx.fillStyle =
    report.grade === 'S'
      ? '#F59E0B'
      : report.grade === 'A'
        ? '#10B981'
        : report.grade === 'B'
          ? '#38BDF8'
          : '#64748B';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#060B19';
  ctx.font = '900 66px sans-serif';
  ctx.fillText(report.grade, width - 157, 170);
  ctx.font = '700 18px sans-serif';
  ctx.fillText(`SCORE ${report.overallScore}`, width - 157, 202);

  // Playing XI Rows
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F59E0B';
  ctx.font = '800 26px sans-serif';
  ctx.fillText('PROJECTED PLAYING XI', 68, 308);

  const rowStartY = 332;
  const rowH = 88;
  xi.slots.forEach((slot, idx) => {
    const y = rowStartY + idx * (rowH + 10);
    drawRoundedRect(ctx, 64, y, width - 128, rowH, 16);
    ctx.fillStyle = slot.player ? 'rgba(15, 23, 42, 0.86)' : 'rgba(15, 23, 42, 0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Slot number
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 24px monospace';
    ctx.fillText(String(slot.position).padStart(2, '0'), 88, y + 53);

    // Initials circle
    ctx.beginPath();
    ctx.arc(166, y + 44, 26, 0, Math.PI * 2);
    ctx.fillStyle = slot.player ? meta.primaryColor : '#1E293B';
    ctx.fill();
    ctx.fillStyle = slot.player ? '#060B19' : '#64748B';
    ctx.font = '800 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slot.player ? slot.player.initials : '--', 166, y + 51);

    // Player Name & Role
    ctx.textAlign = 'left';
    ctx.fillStyle = slot.player ? '#FFFFFF' : '#64748B';
    ctx.font = '700 28px sans-serif';
    ctx.fillText(
      slot.player ? slot.player.name : `Vacant (${slot.expectedLabel})`,
      216,
      y + 42,
    );

    if (slot.player) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 18px sans-serif';
      const osTag = slot.player.isOverseas ? '  •  OVERSEAS' : '';
      const retTag = slot.isRetained ? '  •  RETAINED' : '';
      ctx.fillText(
        `${slot.player.role}  •  OVR ${slot.player.rating}${osTag}${retTag}`,
        216,
        y + 70,
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FCD34D';
      ctx.font = '700 26px monospace';
      ctx.fillText(formatLakhs(slot.priceLakhs), width - 92, y + 54);
      ctx.textAlign = 'left';
    }
  });

  // Footer Metrics
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px monospace';
  ctx.fillText(
    `BAT ${report.battingFirepower}  |  BOWL ${report.bowlingBalance}  |  BENCH ${report.benchDepth}  |  PURSE EFF ${report.purseEfficiency}`,
    68,
    height - 62,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('IPL AUCTION WAR ROOM', width - 68, height - 62);

  const link = document.createElement('a');
  link.download = `${teamId.toLowerCase()}-playing-xi-poster.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
