import { Component, computed, input } from '@angular/core';

// Keep the same print across SSR, hydration and different positions in a list.
const scenes = ['boats', 'lighthouse', 'house', 'train', 'shore'] as const;

function sceneFor(id: string) {
  let index = 0;
  for (const char of id) index += char.charCodeAt(0);
  return scenes[index % scenes.length];
}

// Group the small wave strokes by ink so the illustration needs only three paths.
function reflections() {
  let seed = 5;
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const paths = ['', '', ''];
  for (let i = 0; i < 165; i++) {
    const depth = next();
    const x = Math.round(85 + depth * 380);
    const y = Math.round(183 + next() * (100 * depth + 18));
    const width = Math.round(7 + next() * 65);
    const height = (1 + next() * 2.5).toFixed(1);
    paths[i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0] +=
      `M${x} ${y}l${width} ${i % 2} ${(-width * .72).toFixed(1)} ${height}z`;
  }
  return paths;
}

const water = reflections();

@Component({
  selector: 'app-reading-scene',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host { display: block; pointer-events: none; }
    svg { display: block; width: 100%; height: auto; stroke: none; }
  `,
  template: `
    @let scene = variant();
    <svg viewBox="0 0 480 310" focusable="false">
      <circle fill="var(--spot)" [attr.cx]="scene === 'house' ? 380 : scene === 'lighthouse' ? 217 : 290" cy="119" r="65"/>
      <path fill="var(--sky)" d="M60 172l61-13 49-1 48-17 19-4 34 8 25-6 55 12 91-25 38 3v52Z"/>
      <path fill="var(--sea)" d="M155 179l68-10 40-3 50-16 21 4 17-6 26-1 35-30 30-7 38-25v94Z"/>
      <path fill="var(--rock)" d="M300 180l38-14 40-6 28-17 30-2 16-19 28-14v73Z"/>
      @if (scene === 'house' || scene === 'train') {
        <path fill="var(--sea)" d="M104 190Q233 153 480 170V242L390 223l-140-19-78 3Z"/>
      }
      @switch (scene) {
        @case ('lighthouse') {
          <path fill="var(--rock)" d="M326 180l11-95h20l10 95ZM334 83v-5l11-9 14 9v5z"/>
          <path fill="var(--spot)" d="M337 87h17v9h-17z"/>
          <path fill="var(--page)" d="M338 103h5l-3 44h-6z"/>
        }
        @case ('house') {
          <path fill="var(--rock)" d="M195 182v-43l40-32 58 16 26 17-11 1v42ZM259 114v-21h13v23z"/>
          <path fill="var(--page)" d="M202 140l33-25 20 24v36h-53Z"/>
          <path fill="var(--sea)" d="M223 181v-31h13v31z"/>
          <path fill="var(--spot)" d="M267 149h9v14h-9zm21 0h9v14h-9z"/>
        }
        @case ('train') {
          <path fill="var(--rock)" d="M66 180l365-23 4 8-369 18zM152 171v-38l9-10 110-5 15 13v36z"/>
          <path fill="var(--spot)" d="M161 139l103-5v13l-103 6z"/>
          <path stroke-width="4" stroke="var(--rock)" d="M180 136v22m19-23v20m20-22v21m20-22v21m72 18V65m-5 8h64"/>
          <path fill="none" stroke="var(--rock)" stroke-width="2" d="M71 72q114 51 241 2 65 21 164-12"/>
        }
      }
      <path fill="var(--sky)" [attr.d]="waves[0]" />
      <path fill="var(--sea)" [attr.d]="waves[1]" />
      <path fill="var(--rock)" [attr.d]="waves[2]" />
      @for (placement of boats(); track placement) {
        <g [attr.transform]="placement">
          <path fill="var(--rock)" d="M0-15Q26-7 81-18L70-3Q37 4 9-2ZM44-13l-2-53 4 1 1 51"/>
          <path fill="var(--sea)" d="M39-61Q27-44 10-19l30-4z"/>
          <path fill="var(--rock)" d="M49-55l1 31 16-3Z"/>
          <path fill="var(--rock)" opacity=".53" d="M5 4l69-1-31 4 19 3H21L43 7z"/>
        </g>
      }
      <path d="M110 100q18 0 24 11 5-11 22-12m-5-26q14 1 20 9 5-10 20-10m-3 40q9 0 14 7 6-7 15-7"
        fill="none" stroke="var(--rock)" stroke-width="3.3" stroke-linecap="round"/>
    </svg>
  `,
})
export class ReadingScene {
  readonly workId = input.required<string>();
  readonly variant = computed(() => sceneFor(this.workId()));
  readonly waves = water;
  readonly boats = computed(() => {
    switch (this.variant()) {
      case 'boats': return ['translate(246 227) scale(1.3)', 'translate(135 196) scale(.75)'];
      case 'lighthouse': return ['translate(105 207) scale(.9)'];
      default: return [];
    }
  });
}
