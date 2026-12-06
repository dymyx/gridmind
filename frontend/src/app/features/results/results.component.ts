import { Component, OnInit } from '@angular/core'
import { themeQuartz, type ColDef } from 'ag-grid-community'
import { finalize, forkJoin } from 'rxjs'
import { IRace, IUserSeasonStanding } from '../../shared/types/api.types'
import { ResultService } from './result.service'

import { Router } from '@angular/router'
import { DictService } from '../../services/dict.service'
import { ProfileService } from '../profile/profile.service'
import tableConfig from './table.config.json'

interface IStatCard {
  label: string;
  value: string | number;
}

@Component({
  selector: 'app-results',
  standalone: false,
  templateUrl: './results.component.html',
  styleUrl: './results.component.scss',
})
export class ResultsComponent implements OnInit {
  public loading: boolean = false;

  public lastRaces: IRace[] = [];
  public globalStanding: IUserSeasonStanding[] = [];

  public tableColumns = this.buildColumns(tableConfig.global);

  public stats: IStatCard[] = [];
  private currentUser: any;

  public infoText: string = '';

  private readonly phrases = [
    'we... we are checking...',
    'tu tu tu...',
    'extraxt data...',
    'GP2 Engine! GP2!...',
    'sbinnala...',
    'smooth operator...',
    'copy, we are looking',
  ];

  public readonly customThemeTable = themeQuartz.withParams({
    wrapperBorder: false, // выкл внешнюю обводку
  });

  constructor(
    private resultService: ResultService,
    private dictService: DictService,
    private profileService: ProfileService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  private buildStats(standing: IUserSeasonStanding[], userId: string | undefined): IStatCard[] {
    const row = standing.find((res) => res.user_id === userId);

    if (!row) return [];

    return [
      {
        label: 'Your scores',
        value: row.points,
      },
      {
        label: 'Position',
        value: row.number,
      },
      {
        label: 'Accuracy',
        value: row.predictions ? `${Math.round((row.correct / row.predictions) * 100)}%` : '-',
      },
      {
        label: 'Streak',
        value: '-',
      },
    ];
  }

  private loadData() {
    this.infoText = this.randomInfoText();
    this.loading = true;

    forkJoin({
      lastRaces: this.resultService.getLastRaces(),
      global: this.dictService.getSeasonUserStanding(),
      user: this.profileService.getProfile(),
    })
    .pipe(finalize(() => this.loading = false))
    .subscribe(({ lastRaces, global, user }) => {
      this.lastRaces = lastRaces ?? [];
      this.globalStanding = global ?? [];

      this.currentUser = user;
      this.stats = this.buildStats(global, user?.id);
    });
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

  private randomInfoText() {
    return this.phrases[Math.floor(Math.random() * this.phrases.length)];
  }

  public onClickGrandPrix(id: string) {
    this.router.navigate(['/schedule', id]);
  }

  hightlightRow = (params: any) => {
    if (params.data.number === 1) {
      return { background: '#FFE58A' };
    }

    if (params.data.number === 2) {
      return { background: '#DCE1E8' };
    }

    if (params.data.number === 3) {
      return { background: '#F2C6A0' };
    }

    if (params.data.username === this.currentUser.username) {
      return { background: '#FADBD8' };
    }

    return undefined;
  };
}
