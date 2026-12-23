export default function CoachStarter({ onDraft, disabled, target }) {
  return (
    <button
      type="button"
      className="mx-3 my-1 min-h-10 self-start rounded-full border border-yellow-400/60 bg-black/80 px-4 text-sm font-semibold text-yellow-300 hover:bg-black disabled:opacity-50"
      disabled={disabled}
      onClick={() => {
        onDraft('Coach me. Help me plan my next session.');
        document.getElementById(target)?.focus();
      }}
    >
      Coach me
    </button>
  );
}
