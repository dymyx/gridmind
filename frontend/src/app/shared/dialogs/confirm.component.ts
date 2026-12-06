import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog'
import { Component, Inject } from '@angular/core'

interface ConfirmData {
  title: string;
  text: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: false,
  template: `
    <div class="dialog">
      <h3 class="title">{{data.title}}</h3>
      <p class="text" [innerText]="data.text"></p>
      <div class="btns">
        <button class="btn btn--ghost" (click)="dialogRef.close(false)">Cancel</button>
        <button class="btn btn--ghost" (click)="dialogRef.close(true)">Confirm</button>
      </div>
    </div>
  `,
  styles: `
    .dialog {
      background: #fff;
      padding: 24px;
      border-radius: 8px;
      min-width: 460px;
    }

    .btns {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 10px;
    }
  `
})
export class ConfirmDialogComponent {

  constructor (
    public dialogRef: DialogRef<boolean>,
    @Inject(DIALOG_DATA) public data: ConfirmData,
  ) {}

}
