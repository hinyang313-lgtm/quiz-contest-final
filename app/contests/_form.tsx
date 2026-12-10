// 대회 개최 화면과 대회 고치기 화면이 함께 쓰는 입력칸.
// 공고 2.6절 표지: contest-title, contest-starts, contest-ends, contest-save.
// 두 화면은 서로 다른 화면이므로 표지가 한 화면에서 겹치지 않는다.

export function ContestFields({
  title,
  startsLocal,
  endsLocal,
  submitLabel,
}: {
  title?: string
  startsLocal?: string
  endsLocal?: string
  submitLabel: string
}) {
  return (
    <div className="max-w-md space-y-3">
      <div>
        <label htmlFor="title" className="block text-sm">
          대회 제목 (1~100자)
        </label>
        <input
          data-testid="contest-title"
          id="title"
          name="title"
          defaultValue={title ?? ''}
          maxLength={100}
          className="w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900"
        />
      </div>
      <div>
        <label htmlFor="starts_at" className="block text-sm">
          시작 시각
        </label>
        <input
          data-testid="contest-starts"
          id="starts_at"
          name="starts_at"
          type="datetime-local"
          defaultValue={startsLocal ?? ''}
          className="w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900"
        />
      </div>
      <div>
        <label htmlFor="ends_at" className="block text-sm">
          종료 시각
        </label>
        <input
          data-testid="contest-ends"
          id="ends_at"
          name="ends_at"
          type="datetime-local"
          defaultValue={endsLocal ?? ''}
          className="w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900"
        />
      </div>
      <p className="text-xs text-neutral-600 dark:text-neutral-400">
        대회 길이는 6분 이상 24시간 이하입니다 (공고 2.2절 3번).
      </p>
      <button
        data-testid="contest-save"
        type="submit"
        className="rounded bg-neutral-900 px-3 py-1.5 text-white dark:bg-white dark:text-neutral-900"
      >
        {submitLabel}
      </button>
    </div>
  )
}
