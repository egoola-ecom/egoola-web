import { OperateGate } from "../jobs/operate-gate";

export default function PaymentsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <OperateGate name="Payments">{children}</OperateGate>;
}
