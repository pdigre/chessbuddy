import '../../core/service/index.service';
import 'chessboard-element';
import './styles.css';
import { provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { registerServiceWorker } from '../../core/service/browser.util';
import { AppComponent } from './app.component';

bootstrapApplication(AppComponent, {
  providers: [provideZonelessChangeDetection()],
}).catch(err => console.error(err));

registerServiceWorker();
