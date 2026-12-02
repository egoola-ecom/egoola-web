import { OperateGate } from "../jobs/operate-gate";

export default function ReviewsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <OperateGate>{children}</OperateGate>;
}
