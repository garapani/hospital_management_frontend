/**
 * Radiology domain model — field names mirror the backend radiology module
 * (entities/radiology-requisition.entity.ts, entities/radiology-imaging-type.entity.ts,
 * entities/radiology-imaging-item.entity.ts, dto/enter-report.dto.ts).
 */

export interface RadiologyOrderItem {
  id: string;
  orderId: string;
  itemType: string;
  itemDescription: string;
  priority: string;
  status: string;
  completedBy: string | null;
  completedAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RadiologyRequisition {
  id: string;
  orderItemId: string;
  /** Resolved server-side via the order item's order — null only if the join somehow misses. */
  patientId: string | null;
  imagingItemId: string;
  requisitionNumber: string;
  status: string; // 'Pending' | 'Scanned' | 'ReportEntered' | 'Verified' | 'Cancelled'
  scannedBy: string | null;
  scannedAt: string | null;
  reportText: string | null;
  indication: string | null;
  performerId: string | null;
  reportEnteredBy: string | null;
  reportEnteredAt: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  /** Joined by the list endpoint (leftJoinAndSelect orderItem); not present on getById. */
  orderItem?: RadiologyOrderItem | null;
}

export interface RadiologyImagingType {
  id: string;
  name: string;
  procedureCoding: string | null;
  displaySequence: number;
  createdAt: string;
  updatedAt: string;
}

export interface RadiologyImagingItem {
  id: string;
  imagingTypeId: string;
  name: string;
  procedureCode: string | null;
  displaySequence: number;
  price: number | null;
  /** HSN/SAC code used to resolve the GST rate at charge-capture; null = billing default. */
  hsnSacCode: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRadiologyImagingItemDto {
  imagingTypeId: string;
  name: string;
  procedureCode?: string;
  displaySequence?: number;
  price?: number;
  hsnSacCode?: string | null;
}

export interface UpdateRadiologyImagingItemDto {
  name?: string;
  procedureCode?: string;
  displaySequence?: number;
  price?: number;
  /** null clears the code. */
  hsnSacCode?: string | null;
}

export interface EnterReportDto {
  reportText: string;
  indication?: string;
  reportEnteredBy?: string;
}

export interface CreateRadiologyRequisitionDto {
  orderItemId: string;
  imagingItemId: string;
}

export interface RadiologyListFilters {
  orderItemId?: string;
  status?: string;
  imagingItemId?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedRadiologyRequisitions {
  data: RadiologyRequisition[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const RADIOLOGY_STATUSES = [
  'Pending',
  'Scanned',
  'ReportEntered',
  'Verified',
  'Cancelled',
];

export const NON_TERMINAL_RADIOLOGY_STATUSES = [
  'Pending',
  'Scanned',
  'ReportEntered',
];

const STATUS_SEVERITY: Record<
  string,
  'success' | 'warn' | 'danger' | 'info' | 'secondary'
> = {
  Pending: 'warn',
  Scanned: 'info',
  ReportEntered: 'info',
  Verified: 'success',
  Cancelled: 'danger',
};

export function radiologyStatusSeverity(
  status: string,
): 'success' | 'warn' | 'danger' | 'info' | 'secondary' {
  return STATUS_SEVERITY[status] ?? 'secondary';
}
