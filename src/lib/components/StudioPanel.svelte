<script>
  import { ui, prefs } from '$lib/studio.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { syncState } from '$lib/db/connections.svelte.js';
  import { speech } from '$lib/devices.svelte.js';
  import Settings from '$lib/components/Settings.svelte';
  import AdminInspector from '$lib/components/AdminInspector.svelte';
  import ProductionVault from '$lib/components/ProductionVault.svelte';
  import TitlePage from '$lib/components/TitlePage.svelte';
  import WriterStudio from '$lib/components/WriterStudio.svelte';
  import SceneNavigator from '$lib/components/SceneNavigator.svelte';
  import CharacterBreakdown from '$lib/components/CharacterBreakdown.svelte';
  import Shortcuts from '$lib/components/Shortcuts.svelte';
  import RigSettings from '$lib/components/RigSettings.svelte';
  import GatekeeperModal from '$lib/components/GatekeeperModal.svelte';
  import BeatBoard from '$lib/components/BeatBoard.svelte';
  import RevisionManager from '$lib/components/RevisionManager.svelte';
  import TableReadStudio from '$lib/components/TableReadStudio.svelte';
</script>
{#if ui.drawer==='settings'}<Settings/>
{:else if ui.drawer==='vault' || ui.drawer==='export'}<ProductionVault/>
{:else if ui.drawer==='share' || ui.drawer==='receive'}
  {#await import('$lib/components/ShareProject.svelte') then module}<module.default receive={ui.drawer==='receive'}/>{/await}
{:else if ui.drawer==='title'}<TitlePage/>
{:else if ui.drawer==='studio'}<WriterStudio/>
{:else if ui.drawer==='scenes'}<SceneNavigator/>
{:else if ui.drawer==='cast'}<CharacterBreakdown/>
{:else if ui.drawer==='beats' && prefs.tier!=='Standard'}<BeatBoard/>
{:else if ui.drawer==='read'}<TableReadStudio/>
{:else if ui.drawer==='revisions' && prefs.tier!=='Standard'}<RevisionManager/>
{:else if ui.drawer==='help'}<Shortcuts/>
{:else if ui.drawer==='rig'}<RigSettings/>
{:else if ui.drawer==='permissions'}<GatekeeperModal/>
{:else if ui.drawer==='apk'}
  {#await import('$lib/components/DownloadHubModal.svelte') then module}<module.default/>{/await}
{:else if ui.drawer==='inspector' && prefs.tier==='Admin'}<AdminInspector queue={syncState.queue} {speech} pages={project.plan.pages}/>{/if}
