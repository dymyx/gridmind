import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { map, Observable, of, timer } from 'rxjs';
import { IRace } from '../../types/api.types';

import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import { PredictMode } from '../../types/base.types';
dayjs.extend(duration);

@Component({
  selector: 'app-upcoming-race',
  standalone: false,
  templateUrl: './upcoming-race.component.html',
  styleUrl: './upcoming-race.component.scss',
})
export class UpcomingRaceComponent implements OnChanges {
  @Input() upcomingRace: IRace | null = null;
  @Input() typeViewPrediction: PredictMode = 'create';
  @Output() setPrediction = new EventEmitter<void>();

  public countdown$?: Observable<any>;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['upcomingRace']) {
      const date = this.upcomingRace?.raceDate;
      this.countdown$ = date ? timer(0, 1000).pipe(map(() => this.timer(date))) : of(null);
    }
  }

  private timer(date: string) {
    if (!date) return null;
    const diff = dayjs.duration(Math.max(dayjs(date).diff(dayjs()), 0));
    const lockAt = dayjs(date).subtract(5, 'hours');
    const locked = lockAt.isBefore(dayjs());

    return {
      days: diff.days(),
      hours: diff.hours(),
      minutes: diff.minutes(),
      seconds: diff.seconds(),
      predict: dayjs.duration(Math.max(lockAt.diff(dayjs()), 0)).format('DD:HH:mm:ss'),
      locked,
    };
  }
}
