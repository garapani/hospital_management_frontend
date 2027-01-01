export interface Department {
  id: string;
  departmentCode: string;
  departmentName: string;
  description: string | null;
  isAppointmentApplicable: boolean;
  parentDepartmentId: string | null;
  roomNumber: string | null;
  noticeText: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Write payload for `POST /departments` — mirrors backend CreateDepartmentDto. Server-managed
 *  fields (`id`, `isActive`, audit columns) are intentionally not part of it. */
export interface CreateDepartmentDto {
  departmentCode: string;
  departmentName: string;
  description?: string;
  isAppointmentApplicable?: boolean;
  parentDepartmentId?: string;
  roomNumber?: string;
  noticeText?: string;
}

export interface Ward {
  id: string;
  wardCode: string;
  wardName: string;
  wardType: string;
  bedCapacity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Write payload for `POST /wards` — mirrors backend CreateWardDto. */
export interface CreateWardDto {
  wardCode: string;
  wardName: string;
  wardType?: string;
  bedCapacity?: number;
}

export interface DepartmentCatalog {
  id: string;
  departmentCode: string;
  departmentName: string;
  description: string | null;
  isAppointmentApplicable: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface CreateDepartmentCatalogDto {
  departmentCode: string;
  departmentName: string;
  description: string | null;
  isAppointmentApplicable: boolean;
}

export interface LookupData {
  code: string;
  label: string;
}

export interface Bed {
  id: string;
  wardId: string;
  bedNumber: string;
  bedType: string | null;
  status: string;
  isActive: boolean;
  createdAt: string;
}

/** Write payload for `POST /wards/:wardId/beds` — mirrors backend CreateBedDto. */
export interface CreateBedDto {
  bedNumber: string;
  bedType?: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  priority: number;
  isCrossTenant: boolean;
  bypassesPermissionChecks: boolean;
  isActive: boolean;
}

/** Write payload for `PATCH /roles/:id` — mirrors backend UpdateRoleDto. */
export interface UpdateRoleDto {
  description?: string;
  priority?: number;
}

/** Write payload for `PATCH /catalogs/departments/:id` — mirrors backend
 *  UpdatePlatformDepartmentDto. */
export interface UpdateDepartmentCatalogDto {
  departmentName?: string;
  description?: string | null;
  isAppointmentApplicable?: boolean;
}

export interface CreateRoleDto {
  name: string;
  description: string;
  priority: number;
  isCrossTenant?: boolean;
}
