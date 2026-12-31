import QRCode from "qrcode";

interface QrCodeProps {
  value: string;
  label: string;
}

export async function QrCode({ value, label }: QrCodeProps) {
  const rawSvg = await QRCode.toString(value, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    color: {
      dark: "#2b1d14",
      light: "#fffdf7",
    },
  });

  const svg = rawSvg.replace(
    "<svg ",
    `<svg role="img" aria-label="${label.replace(/"/g, "&quot;")}" `,
  );

  return (
    <div className="qr-wrap">
      <div className="qr-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="qr-caption">Scan in your F-Droid client</p>
    </div>
  );
}
