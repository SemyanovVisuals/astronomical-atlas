/** Things that stop the sky from showing. Declaration order = display priority. */
export enum Issue {
  NoInternet,
  LocationError,
  NoFix,
  Searching,
  NoHeading,
}

/** 'problem' = the user must act; 'progress' = just wait. Picks the title colour. */
type Kind = 'problem' | 'progress';

const MESSAGES: Record<Issue, { title: string; body: string; kind: Kind }> = {
  [Issue.NoInternet]: {
    title: 'No internet connection',
    body: "Connect your Spectacles to Wi-Fi or your phone's hotspot to find your location.",
    kind: 'problem',
  },
  [Issue.LocationError]: {
    title: 'Location unavailable',
    body: 'Allow location access for this Lens and make sure your Spectacles are paired in the Spectacles app.',
    kind: 'problem',
  },
  [Issue.NoFix]: {
    title: "Can't find your location",
    body: 'Step outside with a clear view of the sky, then wait a moment.',
    kind: 'problem',
  },
  [Issue.Searching]: {
    title: 'Finding your location…',
    body: 'This can take up to a minute outdoors.',
    kind: 'progress',
  },
  [Issue.NoHeading]: {
    title: 'Compass not ready',
    body: 'Move away from metal and electronics, then slowly look around.',
    kind: 'problem',
  },
};

/** Shows the highest-priority active issue on a panel; hides the panel when there is none. */
@component
export class StatusDisplay extends BaseScriptComponent {
  @input
  panel: SceneObject;
  @input
  titleText: Text;
  @input
  bodyText: Text;
  @input
  @widget(new ColorWidget())
  @hint('Title colour when the user has to do something')
  problemColor: vec4 = new vec4(1.0, 0.72, 0.3, 1); // amber
  @input
  @widget(new ColorWidget())
  @hint('Title colour while just waiting')
  progressColor: vec4 = new vec4(0.56, 0.75, 1.0, 1); // soft blue

  private active = new Set<Issue>();
  // undefined = nothing applied yet, so the first refresh always sets the panel.
  private shown: Issue | null | undefined = undefined;

  set(issue: Issue, isActive: boolean) {
    if (isActive) this.active.add(issue);
    else this.active.delete(issue);
    this.refresh();
  }

  private refresh() {
    const top: Issue | null = this.active.size ? Math.min(...Array.from(this.active)) : null;
    if (top === this.shown) return;
    this.shown = top;

    if (top === null) {
      this.panel.enabled = false;
      return;
    }
    const msg = MESSAGES[top];
    this.titleText.text = msg.title;
    this.titleText.textFill.color = msg.kind === 'problem' ? this.problemColor : this.progressColor;
    this.bodyText.text = msg.body;
    this.panel.enabled = true;
  }
}
