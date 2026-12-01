export type DocMark = { type: string; attrs?: Record<string, unknown> }

export type DocNode = {
  type: string
  attrs?: Record<string, unknown>
  content?: DocNode[]
  text?: string
  marks?: DocMark[]
}

export type DocJson = { type: 'doc'; content?: DocNode[] }

export type Avatar = { color: string } | { photo: string }

export type Profile = { name: string; avatar: Avatar | null }

export type DiaryFont = 'script' | 'book'

export type ExportColumns = 1 | 3

export type Settings = {
  autoLockMinutes: number
  diaryFont: DiaryFont
  exportColumns: ExportColumns
}

export type EntryRow = { date: string; content: DocJson }

export type ExportSelection =
  | { kind: 'months'; months: string[] }
  | { kind: 'range'; from: string; to: string }

export type ExportFormat = 'pdf' | 'docx'

export type ExportRequest = {
  selection: ExportSelection
  format: ExportFormat
  columns: ExportColumns
}

export type ExportResult = 'saved' | 'cancelled' | 'empty'

export type ImportFile = { name: string; modifiedYear: number; html: string | null }

export type UpdateState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'latest' }
  | { kind: 'available'; version: string }
  | { kind: 'downloading'; version: string }
  | { kind: 'ready'; version: string }
  | { kind: 'error' }

export type AppStatus = {
  initialized: boolean
  touchIdAvailable: boolean
  touchIdEnabled: boolean
  screenLockWatched: boolean
  version: string
}

export interface DiaryApi {
  getStatus(): Promise<AppStatus>
  setup(input: { profile: Profile; password: string; enableTouchId: boolean }): Promise<void>
  unlockWithPassword(password: string): Promise<boolean>
  unlockWithTouchId(): Promise<boolean>
  lock(): Promise<void>
  getProfile(): Promise<Profile>
  setProfile(p: Profile): Promise<void>
  getSettings(): Promise<Settings>
  setSettings(s: Partial<Settings>): Promise<void>
  setTouchId(enabled: boolean): Promise<void>
  changePassword(current: string, next: string): Promise<boolean>
  listEntryDates(month: string): Promise<string[]>
  listEntryMonths(): Promise<string[]>
  getEntry(date: string): Promise<DocJson | null>
  saveEntry(date: string, doc: DocJson | null): Promise<void>
  countEntries(selection: ExportSelection): Promise<number>
  exportEntries(req: ExportRequest): Promise<ExportResult>
  readImageFiles(fileUrls: string[]): Promise<(string | null)[]>
  pickDocxFiles(): Promise<string[] | null>
  readDocxFile(path: string): Promise<ImportFile>
  getUpdateState(): Promise<UpdateState>
  onUpdateState(cb: (state: UpdateState) => void): () => void
  checkForUpdates(): Promise<void>
  installUpdate(): Promise<void>
  openDownloadPage(): Promise<void>
  onLockRequest(cb: () => void): () => void
  getPrintJob(): Promise<string | null>
  printDone(error?: string): void
}
