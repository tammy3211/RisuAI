<script lang="ts">
    import { DBState, selectedCharID } from 'src/ts/stores.svelte'
    import { folderStatus, reloadFolder, resolveField } from 'src/ts/BotMaker/saveFolderSync'
    import { folderFor } from 'src/ts/BotMaker/folderRegistry'

    const char = $derived(DBState.db.characters[$selectedCharID])
    const status = $derived($folderStatus[char.chaId])
    const ko = $derived(DBState.db.language === 'ko')
    const button = 'rounded-control bg-darkbutton px-2 py-1 hover:bg-selected disabled:opacity-50'

    function preview(value: unknown) {
        if (value === undefined) return ko ? '(삭제됨)' : '(deleted)'
        return typeof value === 'string' && value ? value : JSON.stringify(value, null, 2)
    }
</script>

<section class="mb-3 rounded-control border border-borderc p-2 text-sm text-textcolor">
    <div class="flex items-center justify-between gap-2">
        <span class="truncate">{folderFor(char)}</span>
        <button class={button} disabled={status?.loading} onclick={() => reloadFolder(char.chaId)}>
            {#if status?.loading}{ko ? '읽는 중…' : 'Loading…'}
            {:else if status?.error}{ko ? '재시도' : 'Retry'}
            {:else}{ko ? '다시 읽기' : 'Reload'}{/if}
        </button>
    </div>
    {#if status?.error}
        <p role="alert" class="mt-2 whitespace-pre-wrap break-all text-draculared">{status.error}</p>
    {/if}
    {#each status?.conflicts ?? [] as conflict (conflict.key)}
        <div class="mt-2 border-t border-borderc pt-2">
            <strong>{conflict.key}</strong> · {ko ? '충돌로 자동 저장 중지' : 'Conflict · autosave paused'}
            {#each ['web', 'file'] as side}
                {@const web = side === 'web'}
                <pre class="my-2 max-h-40 overflow-auto whitespace-pre-wrap break-all bg-darkbg p-2">{preview(web ? Reflect.get(char, conflict.key) : conflict.file)}</pre>
                <button class={button} disabled={status.loading} onclick={() => resolveField(char.chaId, conflict.key, web ? 'web' : 'file')}>
                    {web ? (ko ? '웹 내용 유지' : 'Keep web edit') : (ko ? '파일 내용 적용' : 'Use file')}
                </button>
            {/each}
        </div>
    {/each}
</section>
