declare module 'africastalking' {
  interface ATOptions { username: string; apiKey: string }
  interface SMSSendOptions { to: string[]; message: string; from?: string }
  interface SMSRecipient { status: string; statusCode: number; messageId: string; number: string }
  interface SMSResponse { SMSMessageData: { Recipients: SMSRecipient[] } }
  interface SMS { send(opts: SMSSendOptions): Promise<SMSResponse> }
  interface AT { SMS: SMS }
  function AfricasTalking(opts: ATOptions): AT
  export = AfricasTalking
}
