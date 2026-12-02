import { OperateGate } from "../jobs/operate-gate";

export default function WalletLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <OperateGate>{children}</OperateGate>;
}
