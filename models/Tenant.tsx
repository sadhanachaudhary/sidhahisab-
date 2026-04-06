// models/Tenant.ts
export default class Tenant {
    TenantID: string | number;
    Role?: string;
    Name?: string;

    constructor(TenantID: string | number, Role?: string, Name?: string) {
        this.TenantID = TenantID;
        this.Role = Role;
        this.Name = Name;
    }
}
