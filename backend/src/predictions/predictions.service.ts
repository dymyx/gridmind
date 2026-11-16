import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePredictionDto } from './predictions.dto.js';

@Injectable()
export class PredictionsService {
  constructor(private prisma: PrismaService) {}

  public getUserPredictions(user_id: string, race_id?: string, count?: number) {
    return this.prisma.prediction.findMany({
      where: { user_id, race_id },
      include: {
        results: {
          include: { driver: true },
          orderBy: { predicted_position: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      ...(count && { take: count }),
    });
  }

  public async getTopPredictsByRace(race_id: string, count = 5) {
    const predictions = await this.prisma.prediction.findMany({
      where: { race_id, scoredAt: { not: null } },
      include: {
        results: true,
        user: { select: { id: true, username: true } },
      },
    });

    return predictions
      .map(({ results, ...rest }) => ({
        ...rest,
        total_points: results.reduce((sum, r) => sum + r.points, 0),
      }))
      .sort(
        (a, b) =>
          b.total_points - a.total_points ||
          a.createdAt.getTime() - b.createdAt.getTime(),
      )
      .slice(0, count);
  }

  /**
   * Метод для проверки окна приема прогноза.
   * Проверяет что до гонки осталось больше 5 часов.
   * @param race_id - ID гонки
   * @returns
   */
  private async isPredictionOpen(race_id: string) {
    const race = await this.prisma.race.findUnique({
      where: { id: race_id },
    });

    if (!race) {
      throw new NotFoundException();
    }

    if (race.status === 'finished') {
      return false;
    }

    const deltaTime = 5 * 60 * 60 * 1000;

    return new Date().getTime() > race.raceDate.getTime() - deltaTime
      ? false
      : true;
  }

  /**
   * Функция проверки можно ли делать прогноз или нет
   * @param race_id - айди гонки
   * @returns true/false
   */
  public async getCanPredict(race_id: string) {
    // Проверяем можно ли вообще сделать прогноз для гонки
    const checkRace = await this.isPredictionOpen(race_id);

    if (!checkRace) {
      return false;
    }

    return true;
  }

  /**
   * Метод для сохранения прогноза
   * @param user_id - айди пользователя
   * @param dto - данные прогноза
   * @param method - создать/обновить
   * @returns
   */
  public async savePredict(
    user_id: string,
    dto: CreatePredictionDto,
    method: 'create' | 'update',
  ) {
    const canPredict = await this.getCanPredict(dto.race_id);

    if (!canPredict) {
      throw new ForbiddenException();
    }

    // Проверяем уникальность
    const positions = dto.predicts.map((p) => p.pos);
    const driversIDS = dto.predicts.map((p) => p.driverId);

    if (
      new Set(positions).size !== positions.length ||
      new Set(driversIDS).size !== driversIDS.length
    ) {
      throw new BadRequestException();
    }

    switch (method) {
      case 'create':
        return this.prisma.prediction.create({
          data: {
            user_id,
            race_id: dto.race_id,
            results: {
              create: dto.predicts.map((p) => ({
                driver_id: p.driverId,
                predicted_position: p.pos,
              })),
            },
          },
          include: { results: true },
        });
      case 'update':
        const prediction = await this.prisma.prediction.findUnique({
          where: { user_id_race_id: { user_id, race_id: dto.race_id } },
        });

        if (!prediction) {
          throw new NotFoundException();
        }

        if (prediction.user_id !== user_id) {
          throw new ForbiddenException();
        }

        return this.prisma.prediction.update({
          where: {
            user_id_race_id: { user_id, race_id: dto.race_id },
          },
          data: {
            results: {
              deleteMany: {},
              create: dto.predicts.map((p) => ({
                driver_id: p.driverId,
                predicted_position: p.pos,
              })),
            },
          },
          include: { results: true },
        });
    }
  }

  public async deletePredict(prediction_id: string, user_id: string) {
    const prediction = await this.prisma.prediction.findUnique({
      where: { id: prediction_id },
    });

    if (!prediction) {
      throw new NotFoundException();
    }

    if (prediction.user_id !== user_id) {
      throw new ForbiddenException();
    }

    const canPredict = this.getCanPredict(prediction.race_id);

    if (!canPredict) {
      throw new ForbiddenException();
    }

    this.prisma.$transaction([
      this.prisma.predictionResult.deleteMany({
        where: { prediction_id: prediction.id },
      }),
      this.prisma.prediction.delete({ where: { id: prediction.id } }),
    ]);
  }
}
