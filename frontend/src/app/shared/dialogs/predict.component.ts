import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog'
import { Component, Inject } from '@angular/core'
import { FormGroup } from '@angular/forms'
import { FormlyFieldConfig } from '@ngx-formly/core'
import { IDriver } from '../types/api.types'
import { PredictMode } from '../types/base.types'
import { ConfirmDialogComponent } from './confirm.component'

@Component({
  selector: 'app-predict-dialog',
  standalone: false,
  template: `
    <div class="dialog">
      <h3>{{ type === 'create' ? 'Make prediction' : 'Your prediction' }}</h3>
      <formly-form
        [form]="this.stepForms[this.activeStep]"
        [fields]="this.stepFields[this.activeStep]"
        [model]="model"
        (modelChange)="updateOptions()">
      </formly-form>
      <div class="nav-dots">
        <div class="dot" *ngFor="let step of stepFields; let i = index">
          <i [class.active]="this.activeStep === i"></i>
        </div>
      </div>
      <div class="btns">
        <button class="btn btn--ghost" (click)="dialogRef.close()">Cancel</button>

        <div class="btns__nav">
          <button
            class="btn"
            [style.visibility]="activeStep === 0 ? 'hidden' : 'visible'"
            (click)="prevStep()">
            Back
          </button>

          <button
            *ngIf="activeStep < stepFields.length - 1; else saveBtn"
            class="btn btn--primary"
            (click)="nextStep()"
          >
            Next
          </button>

          <ng-template #saveBtn>
            <button
              *ngIf="type !== 'view'"
              class="btn btn--primary"
              [disabled]="!allStepValid"
              (click)="save()"
            >
              {{ type === 'create' ? 'Save' : 'Update' }}
            </button>
          </ng-template>
        </div>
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
      justify-content: space-between;
      align-items: center;

      &__nav {
        display: flex;
        gap: 10px;
      }
    }

    .nav-dots {
      display: flex;
      flex-direction: row;
      gap: 10px;
      justify-content: center;
      align-items: center;
    }

    .dot i {
      display: block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--color-muted);

      &.active {
        background: var(--color-primary);
      }
    }
  `,
})
export class PredictDialogComponent {
  public form = new FormGroup({});
  public model: Record<string, string> = {};
  public fields: FormlyFieldConfig[] = [];
  public type: PredictMode = 'create';

  public activeStep = 0;
  public stepForms: FormGroup[] = [new FormGroup({}), new FormGroup({}), new FormGroup({})];
  public stepFields: FormlyFieldConfig[][] = [];

  constructor(
    public dialogRef: DialogRef<any>,
    @Inject(DIALOG_DATA)
    public data: {
      raceId: string;
      drivers: IDriver[];
      type: PredictMode;
      values?: [];
    },
    private dialog: Dialog,
  ) {
    this.type = data.type;

    this.fields = [
      {
        key: 'p1',
        type: 'card-select',
        props: {
          label: 'Race winner',
          columns: 3,
          options: []
        }
      },
      {
        key: 'p2',
        type: 'card-select',
        props: {
          label: 'Second place',
          columns: 3,
          options: []
        }
      },
      {
        key: 'p3',
        type: 'card-select',
        props: {
          label: 'Third place',
          columns: 3,
          options: []
        }
      }
    ]

    this.stepFields = this.fields.map((f) => [f]);

    Object.assign(this.model, data.values);

    this.updateOptions();
  }

  public updateOptions() {
    const selected = this.model;

    this.fields.forEach((field) => {
      const taken = Object.entries(selected)
        .filter(([key, id]) => key !== field.key && id)
        .map(([, id]) => id);

      field.props!.options = this.data.drivers
        .map((d) => ({
          value: d.id,
          label: `${d.first_name} ${d.last_name}`,
          color: d.team?.color,
          disabled: taken.includes(d.id),
          view: this.data.type === 'view' ? true : false
        }));
    });
  }

  public save() {
    if (this.data.type === 'view') return;
    const results = Object.entries(this.model)
      .map(([key, driverId]) => ({
        driverId,
        pos: Number(key.slice(1)) // p1 -> 1
      })
    );

    const confirmText = Object.entries(this.model).map(([key, driverId], i) => {
      const driver = this.data.drivers.find(driver => driver.id === driverId)
      return `${i + 1}. ${driver?.first_name} ${driver?.last_name}`
    }).join('\n');

    const ref = this.dialog.open<boolean>(ConfirmDialogComponent, {
      data: {
        title: 'Confirm choise?',
        text: confirmText
      }
    })

    ref.closed.subscribe((confirmed) => {
      if (confirmed) {
        this.dialogRef.close({race_id: this.data.raceId, predicts: results})
      }
    })

  }

  // Multi form methods

  get isFirstStep(): boolean {
    return this.activeStep === 0;
  }

  get isLastStep(): boolean {
    return this.activeStep === this.stepFields.length - 1;
  }

  get allStepValid(): boolean {
    return this.stepForms.every((f) => f.valid)
  }

  nextStep() {
    const form = this.stepForms[this.activeStep];
    if (form.valid) {
      this.activeStep++;
    } else {
      form.markAllAsTouched();
    }
  }

  prevStep() {
    if (this.activeStep > 0) {
      this.activeStep--;
    }
  }
}
