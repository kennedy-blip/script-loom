<script>
  const sections={
    'Page view':[['Next element','Enter'],['Line break','Shift + Enter'],['Cycle element type','Tab'],['Cycle backwards','Shift + Tab'],['Bold, italic, underline','Ctrl + B / I / U'],['Undo, redo','Ctrl + Z / Y'],['Save locally','Ctrl + S']],
    Teleprompter:[['Play / pause','Space'],['Change speed','↑ / ↓'],['Step through text','← / →'],['Return to start','Home'],['Close / return to writing','Esc']]
  };
</script>
{#each Object.entries(sections) as [heading, keys]}
  <div class="stack"><h3>{heading}</h3>
    {#each keys as [label,key]}<div class="between"><span>{label}</span><kbd>{key}</kbd></div>{/each}
  </div>
{/each}
<p class="hint">On Mac, use ⌘ instead of Ctrl. Select text before applying emphasis, or format the entire line without a selection.</p>
<p class="hint">Use <kbd>.</kbd> before a forced scene heading, <kbd>@</kbd> before a character, and <kbd>^</kbd> after a character for dual dialogue.</p>
