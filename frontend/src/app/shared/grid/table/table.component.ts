import { Component, Input } from '@angular/core';
import type { ColDef, GridOptions } from 'ag-grid-community';

@Component({
  selector: 'app-table',
  standalone: false,
  templateUrl: './table.component.html',
  styleUrl: './table.component.scss',
})
export class TableComponent {
  @Input() rowData: any[] = [];
  @Input() columns: ColDef[] = [];
  @Input() viewNumber: boolean = false;
  @Input() getRowStyle?: (params: any) => any; //правило покраски

  public defaultColDef = { sortable: true, filter: false, resizable: true, flex: 1 };

  public gridOptions: GridOptions = {
    localeText: { noRowsToShow: 'Telemetry lost is Sector 3...' },
  };

  get columnDefs(): ColDef[] {
    return [
      {
        field: 'number',
        headerName: '№',
        flex: 0,
        width: 70,
      },
      ...this.columns,
    ];
  }
}
