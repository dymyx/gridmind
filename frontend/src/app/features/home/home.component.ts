import { Dialog } from '@angular/cdk/dialog'
import { Component, OnInit } from '@angular/core'
import type { ColDef } from 'ag-grid-community'
import { EMPTY, filter, finalize, forkJoin, map, Observable, of, switchMap } from 'rxjs'
import { DictService } from '../../services/dict.service'
import { PredictionsService } from '../../services/predictions.service'
import { RacesService } from '../../services/races.service'
import { PredictDialogComponent } from '../../shared/dialogs/predict.component'
import {
  IDriver,
  IDriverStanding,
  IRace,
  IRaceResult,
  ITeamStanding,
  IUserPrediction,
  IUsersGlobalStanding,
} from '../../shared/types/api.types'
import { PredictMode } from '../../shared/types/base.types'
import { IDriverRow, ITeamRow, IUserRow } from '../../shared/types/table.types'
import tableConfig from './table.config.json'

type StandingMode = 'drivers' | 'teams' | 'players';

@Component({
  selector: 'app-home',
  standalone: false,
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  private columnsConfig = tableConfig as Record<StandingMode, ColDef[]>;
  public loading: boolean = false;
  public predictMode: PredictMode = 'create';

  public upcomingRace: IRace | null = null;
  public lastRace: IRaceResult | null = null;
  public lastPrediction: IUserPrediction | null = null;
  public countdown$?: Observable<any>;

  public mode: StandingMode = 'drivers';
  public tableColumns = this.buildColumns(this.columnsConfig[this.mode]);
  public tableData: (IDriverRow | ITeamRow | IUserRow)[] = [];

  private drivers: IDriverRow[] = [];
  private teams: ITeamRow[] = [];
  private global: IUserRow[] = [];

  private driversLists: IDriver[] = [];

  constructor(
    private racesService: RacesService,
    private dictService: DictService,
    private predictionsService: PredictionsService,
    private dialog: Dialog,
  ) {}

  ngOnInit(): void {
    this.loading = true;
    this.loadData();
  }

  private loadData() {
    forkJoin({
      drivers: this.dictService.getDriverStanding(),
      teams: this.dictService.getTeamStanding(),
      global: this.dictService.getGlobalUserStanding(),
      lastData: this.racesService
        .getRaceResult()
        .pipe(
          switchMap((lastRace) =>
            lastRace
              ? this.predictionsService
                  .getUserPredictionByRace(lastRace.race_id)
                  .pipe(map((lastPrediction) => ({ lastRace, lastPrediction })))
              : of({ lastRace: null, lastPrediction: null }),
          ),
        ),

      race: this.racesService.getUpcomingRace().pipe(
        switchMap((upcomingRace) =>
          upcomingRace
            ? forkJoin({
                open: this.predictionsService.canPredict(upcomingRace.id),
                prediction: this.predictionsService.getUserPredictionByRace(upcomingRace.id),
              }).pipe(
                map(({ open, prediction }) => ({
                  upcomingRace,
                  predictMode: !open ? 'view' : prediction ? 'update' : ('create' as PredictMode),
                })),
              )
            : of({ upcomingRace: null, predictMode: 'view' as PredictMode }),
        ),
      ),
    })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe(({ drivers, teams, global, lastData, race }) => {
        this.driversLists = drivers.map((row) => ({...row.driver, team: row.team}));

        this.drivers = this.buildFieldsDrivers(drivers);
        this.teams = this.buildFieldsTeams(teams);
        this.global = this.buildFieldsGlobalUsers(global);
        this.lastRace = lastData.lastRace
          ? {
              ...lastData.lastRace,
              results: lastData.lastRace.results.slice(0, 3),
            }
          : null;
        this.lastPrediction = lastData.lastPrediction;
        this.upcomingRace = race.upcomingRace;
        this.predictMode = race.predictMode;

        this.tableData =
          this.mode === 'drivers' ? this.drivers : this.mode === 'teams' ? this.teams : this.global;
      });
  }

  private buildFieldsDrivers(rows: IDriverStanding[]): IDriverRow[] {
    return rows.map((row) => ({
      number: row.position,
      driver: `${row.driver.first_name} ${row.driver.last_name}`,
      team: row.team?.name,
      points: row.points,
      wins: row.wins,
      trend: row.trend,
    }));
  }

  private buildFieldsTeams(rows: ITeamStanding[]): ITeamRow[] {
    return rows.map((row) => ({
      number: row.position,
      principal: row.team?.principal,
      team: row.team?.name,
      points: row.points,
      wins: row.wins,
      trend: row.trend,
    }));
  }

  private buildFieldsGlobalUsers(rows: IUsersGlobalStanding[]): IUserRow[] {
    return rows.map((row) => ({
      number: row.number,
      username: row.username,
      points: row.points,
      predictions: row.predictions,
      correct: row.correct,
      trend: row.trend,
    }));
  }

  public switchFilter(mode: StandingMode) {
    this.mode = mode;
    this.tableColumns = this.buildColumns(this.columnsConfig[mode]);
    this.tableData =
      mode === 'drivers' ? this.drivers : mode === 'teams' ? this.teams : this.global;
  }

  private formatTrend(value: number | null | undefined): string {
    if (value == null) return '-';
    if (value > 0) return `▲ ${value}`;
    if (value < 0) return `▼ ${Math.abs(value)}`;

    return '=';
  }

  private buildColumns(columns: ColDef[]): ColDef[] {
    return columns.map((column) => {
      switch (column.field) {
        case 'trend':
          return {
            ...column,
            valueFormatter: (params) => this.formatTrend(params.value),
            cellClassRules: {
              'trend--up': (params) => params.value > 0,
              'trend--down': (params) => params.value < 0,
              'trend--same': (params) => params.value === 0,
              'trend--none': (params) => params.value == null,
            },
          };
        default:
          return column;
      }
    });
  }

  private buildDialogData(race: IRace): Observable<any> {
    const base = { raceId: race.id, drivers: this.driversLists, type: this.predictMode };

    if (this.predictMode === 'create') {
      return of(base);
    }

    return this.predictionsService.getUserPredictionByRace(race.id).pipe(
      switchMap((prediction) =>
        prediction
          ? of({
              ...base,
              values: Object.fromEntries(
                prediction.results?.map((r) => [`p${r.predicted_position}`, r.driver_id]) ?? [],
              ),
            })
          : EMPTY,
      ),
    );
  }

  public openPredict() {
    if (!this.upcomingRace) return;

    const method = this.predictMode as 'create' | 'update';

    this.buildDialogData(this.upcomingRace)
      .pipe(
        switchMap((data) => this.dialog.open(PredictDialogComponent, { data }).closed),
        filter(Boolean), // в режиме view диалог закрывается без результата
        switchMap((result) => this.predictionsService.setPrediction(result, method)),
      )
      .subscribe(() => (this.predictMode = 'update'));
  }
}
