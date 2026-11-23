import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

interface IRankItem {
  id: string;
  points: number;
  wins: number;
}

@Injectable()
export class StandingsService {
  constructor(private prisma: PrismaService) {}

  private rankPosition(items: IRankItem[]) {
    const sorted = [...items].sort(
      (a, b) => b.points - a.points || b.wins - a.wins,
    );

    const positions = new Map<string, number>();

    sorted.forEach((item, i) => {
      const prev = sorted[i - 1];
      const isDraw =
        prev && prev.points === item.points && prev.wins === item.wins;

      positions.set(item.id, isDraw ? positions.get(prev.id)! : i + 1);
    });

    return positions;
  }

  async getDriverStanding(year?: number) {
    const lastRace = await this.prisma.race.findFirst({
      where: {
        season: year ? { year } : { status: 'active' },
        status: 'finished',
      },
      orderBy: { round: 'desc' },
      include: { raceResults: true },
    });

    const standing = await this.prisma.driverStanding.findMany({
      where: { season: year ? { year } : { status: 'active' } },
      include: { driver: true, team: true },
      orderBy: { position: 'asc' },
    });

    if (!lastRace) {
      return standing.map((row) => ({ ...row, trend: null }));
    }

    const lastRacePoints = new Map(
      lastRace?.raceResults.map((r) => [r.driver_id, r.points]),
    );

    const lastRaceWinners = new Set(
      lastRace?.raceResults
        .filter((r) => r.position === '1')
        .map((r) => r.driver_id),
    );

    const prevPositions = this.rankPosition(
      standing.map((row) => ({
        id: row.driver_id,
        points: row.points - (lastRacePoints.get(row.driver_id) ?? 0),
        wins: row.wins - (lastRaceWinners.has(row.driver_id) ? 1 : 0),
      })),
    );

    return standing.map((row) => {
      const prevPosition = prevPositions.get(row.driver_id);

      return {
        ...row,
        trend: prevPosition === undefined ? null : prevPosition - row.position,
      };
    });
  }

  async getTeamStanding(year?: number) {
    const lastRace = await this.prisma.race.findFirst({
      where: {
        season: year ? { year } : { status: 'active' },
        status: 'finished',
      },
      orderBy: { round: 'desc' },
      include: { raceResults: true },
    });

    const standing = await this.prisma.teamStanding.findMany({
      where: { season: year ? { year } : { status: 'active' } },
      include: { team: true },
      orderBy: { position: 'asc' },
    });

    if (!lastRace) {
      return standing.map((row) => ({ ...row, trend: null }));
    }

    const lastRacePoints = new Map(
      lastRace?.raceResults.map((r) => [r.team_id, r.points]),
    );

    const lastRaceWinners = new Set(
      lastRace?.raceResults
        .filter((r) => r.position === '1')
        .map((r) => r.team_id),
    );

    const prevPositions = this.rankPosition(
      standing.map((row) => ({
        id: row.team_id,
        points: row.points - (lastRacePoints.get(row.team_id) ?? 0),
        wins: row.wins - (lastRaceWinners.has(row.team_id) ? 1 : 0),
      })),
    );

    return standing.map((row) => {
      const prevPosition = prevPositions.get(row.team_id);

      return {
        ...row,
        trend: prevPosition === undefined ? null : prevPosition - row.position,
      };
    });
  }

  public async getUserStandings(season?: boolean) {
    const rows = season
      ? await this.prisma.userSeasonStanding.findMany({
          include: { user: { select: { username: true } } },
        })
      : await this.prisma.userGlobalStanding.findMany({
          include: { user: { select: { username: true } } },
        });

    const lastRace = await this.prisma.race.findFirst({
      where: {
        ...(season ? { season: { status: 'active' } } : {}),
        predictions: { some: { scoredAt: { not: null } } },
      },
      orderBy: [{ season: { year: 'desc' } }, { round: 'desc' }],
      include: {
        predictions: {
          where: { scoredAt: { not: null } },
          include: { results: true },
        },
      },
    });

    const lastPoints = new Map<string, number>();
    const lastCorrect = new Map<string, number>();

    lastRace?.predictions.forEach((pred) => {
      lastPoints.set(
        pred.user_id,
        pred.results.reduce((score, res) => score + res.points, 0),
      );
      lastCorrect.set(
        pred.user_id,
        pred.results.filter((res) => res.points > 0).length,
      );
    });

    const prevPosition = this.rankPosition(
      rows.map((row) => ({
        id: row.user_id,
        points: row.points - (lastPoints.get(row.user_id) ?? 0),
        wins: row.correct - (lastCorrect.get(row.user_id) ?? 0),
      })),
    );

    return rows.map(({ user, position, ...rest }) => {
      const prev = prevPosition.get(rest.user_id);

      return {
        ...rest,
        number: position,
        username: user.username,
        trend: !lastRace || prev === undefined ? null : prev - position,
      };
    });
  }
}
