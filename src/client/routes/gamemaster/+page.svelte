<script lang="ts">
	import InviteBar from '@client/lib/components/gamemaster/InviteBar.svelte';
	import NextStepPanel from '@client/lib/components/gamemaster/NextStepPanel.svelte';
	import PlayerPanel from '@client/lib/components/gamemaster/PlayerPanel.svelte';
	import QuestionPanel from '@client/lib/components/gamemaster/QuestionPanel.svelte';
	import SettingsPanel from '@client/lib/components/gamemaster/SettingsPanel.svelte';
	import VodNinjaWrapper from '@client/lib/components/cam/VodNinjaWrapper.svelte';
	import { gameMasterMirrored, gameMasterStreamId } from '@client/lib/stores/CredentialStore';
</script>

<main class="mx-auto grid max-w-[110rem] items-start gap-4 p-4 lg:grid-cols-[3fr_2fr]">
	<div class="flex min-w-0 flex-col gap-4">
		<NextStepPanel />
		<PlayerPanel />
	</div>
	<div class="flex min-w-0 flex-col gap-4">
		<div class="flex items-center gap-4">
			<div class="aspect-video w-48 shrink-0 overflow-hidden rounded-2xl" title="Deine Kamera">
				<VodNinjaWrapper streamId={$gameMasterStreamId} publish mirrored={$gameMasterMirrored} />
			</div>
			<InviteBar />
		</div>
		<SettingsPanel />
		<QuestionPanel />
	</div>
</main>
