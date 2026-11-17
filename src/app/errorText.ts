/** The message of an error, without the "Error invoking remote method …" Electron puts before errors from the main process. */
export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error)
  return message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}
