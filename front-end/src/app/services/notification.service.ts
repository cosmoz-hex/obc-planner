import {Injectable} from '@angular/core';
import type WaToast from '@awesome.me/webawesome/dist/components/toast/toast.js';

/**
 * Notifications transitoires non bloquantes (toasts fermables, auto-dismiss).
 *
 * L'hôte unique `<wa-toast>` est placé dans le layout et attaché via {@link attach}.
 * Les messages sont déjà traduits par l'appelant et affichés en texte brut (sans allowHtml).
 * Sans hôte attaché, l'appel est ignoré.
 */
@Injectable({providedIn: 'root'})
export class NotificationService {
  #host: WaToast | null = null;

  /** Attache (ou détache avec `null`) l'élément `<wa-toast>` hôte. */
  attach(host: WaToast | null): void {
    this.#host = host;
  }

  /** Affiche une notification d'erreur (variant danger). */
  error(message: string): void {
    void this.#host?.create(message, {variant: 'danger', icon: 'triangle-exclamation'});
  }

  /** Affiche une notification de succès (variant success). */
  success(message: string): void {
    void this.#host?.create(message, {variant: 'success', icon: 'circle-check'});
  }
}
