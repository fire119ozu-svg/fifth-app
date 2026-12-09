export type CameraErrorKind = 'insecure' | 'unsupported' | 'denied' | 'not-found' | 'in-use' | 'unknown';

export interface CameraErrorInfo {
  kind: CameraErrorKind;
  title: string;
  /** iPhone Safari 向けの案内 */
  steps: string[];
}

export function describeCameraError(e: unknown): CameraErrorInfo {
  const name = (e as { name?: string })?.name ?? '';
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return {
      kind: 'insecure',
      title: 'HTTPS接続でないためカメラを使えません',
      steps: [
        'カメラは https:// または localhost でのみ利用できます。',
        'HTTPSで配信されたURLから開き直してください。',
        '下の「バーコード番号を手入力」も利用できます。',
      ],
    };
  }
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return {
      kind: 'denied',
      title: 'カメラへのアクセスが許可されていません',
      steps: [
        'Safari：アドレスバー左の「ぁあ」→「Webサイトの設定」→「カメラ」を「許可」にする。',
        'iPhoneの「設定」→「アプリ」→「Safari」→「カメラ」を「確認」または「許可」にする。',
        'ホーム画面のアプリで使う場合も「設定」→「Safari」→「カメラ」を確認してください。',
        '設定後、このページを再読み込みして「カメラを起動」を押してください。',
      ],
    };
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return { kind: 'not-found', title: '利用できるカメラが見つかりません', steps: ['バーコード番号の手入力をご利用ください。'] };
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return {
      kind: 'in-use',
      title: 'カメラを起動できませんでした',
      steps: ['他のアプリやタブがカメラを使用中の可能性があります。閉じてから再試行してください。'],
    };
  }
  if (name === 'NotSupportedError' || name === 'TypeError') {
    return { kind: 'unsupported', title: 'このブラウザはカメラに対応していません', steps: ['iPhoneではSafariで開いてください。手入力も利用できます。'] };
  }
  return { kind: 'unknown', title: 'カメラでエラーが発生しました', steps: ['再試行するか、バーコード番号の手入力をご利用ください。'] };
}
