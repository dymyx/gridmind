import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import dayjs from 'dayjs';
import { RacesService } from '../../services/races.service';
import { IRace } from '../../shared/types/api.types';

@Component({
  selector: 'app-schedule',
  standalone: false,
  templateUrl: './schedule.component.html',
  styleUrl: './schedule.component.scss',
})
export class ScheduleComponent implements OnInit {
  public races: IRace[] = [];
  public years = [2026, 2025];
  public selectedYear = this.years[0];

  constructor(
    private racesService: RacesService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.changeSchedule(this.selectedYear);
  }

  public changeSchedule(year: number) {
    this.selectedYear = year;
    this.racesService.getAllRaces(year).subscribe((races) => (this.races = races ?? []));
  }

  public onRaceClick(id: string) {
    this.router.navigate(['/schedule', id]);
  }

  public upcomingLabel(date: string): string {
    const todayDate = dayjs();
    const raceDate = dayjs(date);
    const days = raceDate.diff(todayDate, 'day');

    if (days < 0) return 'Results pending';
    if (days === 0) return 'Lights out today';
    if (days === 1) return 'Lights out tomorrow';
    if (days <= 7) return `Lights out in ${days} days`;
    return `In ${days} days`;
  }
}
