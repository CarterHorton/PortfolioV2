export type Email = { to: string; subject: string; text: string; html: string }
export type Mailer = { send(emails: Email[]): Promise<void> }

export function createMailer(from: string, apiKey?: string): Mailer {
  if (!apiKey) {
    return {
      async send(emails) {
        for (const email of emails) console.log(`[email not sent: RESEND_API_KEY is unset] ${email.subject}\n${email.text}`)
      },
    }
  }
  return {
    async send(emails) {
      const response = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify(
          emails.map((email) => ({ from, ...email })),
        ),
      })
      if (!response.ok) throw new Error(`Resend returned ${response.status}: ${await response.text()}`)
    },
  }
}
