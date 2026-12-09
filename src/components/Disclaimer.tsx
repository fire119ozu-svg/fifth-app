export function Disclaimer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="disclaimer">
        ※本アプリは数量把握の支援ツールです。判定は目安であり、最終的な法令適合の判断は担当者が所轄消防署・自治体の火災予防条例等で確認してください。
      </p>
    );
  }
  return (
    <div className="disclaimer disclaimer--box">
      <strong>ご利用にあたって</strong>
      <ul>
        <li>本アプリは現場の安全管理・数量把握を支援するツールです。表示される判定は目安です。</li>
        <li>最終的な法令適合の判断は、担当者が所轄消防署・関係法令・SDS等で確認してください。</li>
        <li>少量危険物の基準（指定数量の1/5以上）や届出の要否は、市町村の火災予防条例により異なる場合があります。</li>
        <li>第1・2・3・5類の多くは、試験結果による「種別」で指定数量が決まります。</li>
        <li>同一場所で複数の危険物を扱う場合、各倍数の合計が1以上で指定数量以上として扱われます。</li>
      </ul>
    </div>
  );
}
