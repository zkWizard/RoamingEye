/**
 * HTML for the world clocks panel. City names come from the catalog,
 * and any typed picker text is escaped.
 */

import {
  ADD_CITY_LABEL,
  ADD_CITY_PLACEHOLDER,
  CLOCKS_LEAD,
  CLOCKS_TITLE,
  CLOSE_PANEL,
  COPIED_INVITE,
  COPY_INVITE,
  FLY_HERE,
  MEETING_TITLE,
  PICKER_EMPTY,
  REMOVE_CITY,
  RESET_NOW,
  YOUR_TIME_NOW,
} from "./copy";
import type { ClockCity } from "./state";
import type { MeetingTone } from "./meeting";

export interface ClockRowView {
  city: ClockCity;
  clock: string;
  period: string;
  day: string;
}

export interface ClocksPanelModel {
  rows: readonly ClockRowView[];
  pickerOpen: boolean;
  pickerQuery: string;
  pickerCities: readonly ClockCity[];
  previewHour: number | null;
  sliderHour: number;
  meetingTone: MeetingTone;
  meetingLabel: string;
  meetingHint: string;
  whenLabel: string;
  copied: boolean;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cityRow(row: ClockRowView): string {
  const fly =
    row.city.local && row.city.lat === 0 && row.city.lon === 0
      ? ""
      : `<button type="button" class="world-clocks__fly" data-fly="${escapeHtml(row.city.id)}">${FLY_HERE}</button>`;
  const remove = row.city.local
    ? ""
    : `<button type="button" class="world-clocks__remove" data-remove="${escapeHtml(row.city.id)}" aria-label="Remove ${escapeHtml(row.city.name)}">${REMOVE_CITY}</button>`;
  return `<li class="world-clocks__row">
    <p class="world-clocks__city">${escapeHtml(row.city.name)}</p>
    <p class="world-clocks__time">${escapeHtml(row.clock)}</p>
    <p class="world-clocks__meta">
      <span class="world-clocks__period">${escapeHtml(row.period)}</span>
      <span class="world-clocks__day">${escapeHtml(row.day)}</span>
    </p>
    ${fly || remove ? `<div class="world-clocks__row-actions">${fly}${remove}</div>` : ""}
  </li>`;
}

function picker(model: ClocksPanelModel): string {
  const options =
    model.pickerCities.length === 0
      ? `<p class="world-clocks__empty">${PICKER_EMPTY}</p>`
      : `<ul class="world-clocks__picker-list">${model.pickerCities
          .map(
            (city) =>
              `<li><button type="button" class="world-clocks__pick" data-add="${escapeHtml(city.id)}">${escapeHtml(city.name)}</button></li>`
          )
          .join("")}</ul>`;
  return `<div class="world-clocks__picker">
    <label class="world-clocks__picker-label" for="world-clocks-find">${ADD_CITY_LABEL}</label>
    <input id="world-clocks-find" class="world-clocks__find" data-picker-query type="search" value="${escapeHtml(model.pickerQuery)}" placeholder="${ADD_CITY_PLACEHOLDER}" autocomplete="off" />
    ${options}
  </div>`;
}

export function renderClocksPanel(model: ClocksPanelModel): string {
  const liveNote =
    model.previewHour === null
      ? YOUR_TIME_NOW
      : `Previewing ${escapeHtml(model.whenLabel)} your time`;
  return `<div class="world-clocks__panel" role="dialog" aria-modal="false" aria-labelledby="world-clocks-title">
    <div class="world-clocks__head">
      <div>
        <h2 id="world-clocks-title" class="world-clocks__title">${CLOCKS_TITLE}</h2>
        <p class="world-clocks__lead">${CLOCKS_LEAD}</p>
      </div>
      <div class="world-clocks__head-actions">
        ${model.pickerOpen ? "" : `<button type="button" class="world-clocks__add" data-open-picker>${ADD_CITY_LABEL}</button>`}
        <button type="button" class="world-clocks__close" data-close-clocks>${CLOSE_PANEL}</button>
      </div>
    </div>
    <div class="world-clocks__scroll">
      <ul class="world-clocks__list">${model.rows.map(cityRow).join("")}</ul>
      ${model.pickerOpen ? picker(model) : ""}
    </div>
    <section class="world-clocks__meeting" aria-labelledby="world-clocks-meeting">
      <h3 id="world-clocks-meeting" class="world-clocks__meeting-title">${MEETING_TITLE}</h3>
      <p class="world-clocks__when">${liveNote}</p>
      <label class="world-clocks__slider-label" for="world-clocks-slider">Hour of your day</label>
      <input id="world-clocks-slider" class="world-clocks__slider" data-hour-slider type="range" min="0" max="23" step="1" value="${model.sliderHour}" />
      <p class="world-clocks__tone world-clocks__tone--${model.meetingTone}" data-meeting-tone>${escapeHtml(model.meetingLabel)}</p>
      <div class="world-clocks__meeting-actions">
        <button type="button" class="world-clocks__reset" data-reset-now>${RESET_NOW}</button>
        <button type="button" class="world-clocks__copy" data-copy-invite>${model.copied ? COPIED_INVITE : COPY_INVITE}</button>
      </div>
    </section>
  </div>`;
}
