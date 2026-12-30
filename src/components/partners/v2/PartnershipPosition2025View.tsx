import React from "react";
import type { ERPUser } from "../../../types/erp";
import { PartnershipPositionYearView } from "./PartnershipPositionYearView";

interface Props {
  activeSlug: string;
  companyName: string;
  currentUser?: ERPUser;
}

export const PartnershipPosition2025View: React.FC<Props> = ({
  activeSlug,
  companyName,
  currentUser,
}) => (
  <PartnershipPositionYearView
    fiscalYear={2025}
    activeSlug={activeSlug}
    companyName={companyName}
    currentUser={currentUser}
  />
);

export default PartnershipPosition2025View;
