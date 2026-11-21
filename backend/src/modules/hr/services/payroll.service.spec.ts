import { PayrollService } from './payroll.service';

describe('PayrollService – staff sales commission', () => {
  const prisma: any = {
    staffProfile: { findMany: jest.fn() },
    payrollRecord: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    attendance: { findMany: jest.fn() },
    staffCommission: { findMany: jest.fn(), updateMany: jest.fn(), aggregate: jest.fn() },
  };
  const settings: any = {
    getPayrollSettings: jest.fn().mockResolvedValue({ enableTax: true, taxRate: 0.1, enablePension: false, pensionRate: 0 }),
  };
  const service = new PayrollService(prisma, settings, { create: jest.fn() } as any);

  beforeEach(() => jest.clearAllMocks());

  it('adds unpaid commission to the payslip as a Sales Commission line and links it', async () => {
    prisma.staffProfile.findMany.mockResolvedValue([{ id: 'sp-1', baseSalary: 200000, currency: 'NGN' }]);
    prisma.payrollRecord.findUnique.mockResolvedValue(null);
    prisma.attendance.findMany.mockResolvedValue([]);
    prisma.staffCommission.findMany.mockResolvedValue([
      { id: 'c1', amount: 50000 },
      { id: 'c2', amount: 25000 },
    ]);
    prisma.payrollRecord.create.mockResolvedValue({ id: 'pr-1' });

    await service.generate({ periodStart: '2026-11-01', periodEnd: '2026-11-30' } as any);

    const data = prisma.payrollRecord.create.mock.calls[0][0].data;
    expect(data.allowances).toEqual({ 'Sales Commission': 75000 });
    expect(data.grossPay).toBe(275000);
    expect(data.tax).toBeCloseTo(27500);
    expect(data.netPay).toBeCloseTo(247500);
    expect(prisma.staffCommission.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['c1', 'c2'] }, payrollRecordId: null },
      data: { payrollRecordId: 'pr-1' },
    });
  });

  it('leaves payslips without commission unchanged', async () => {
    prisma.staffProfile.findMany.mockResolvedValue([{ id: 'sp-2', baseSalary: 200000, currency: 'NGN' }]);
    prisma.payrollRecord.findUnique.mockResolvedValue(null);
    prisma.attendance.findMany.mockResolvedValue([]);
    prisma.staffCommission.findMany.mockResolvedValue([]);
    prisma.payrollRecord.create.mockResolvedValue({ id: 'pr-2' });

    await service.generate({ periodStart: '2026-11-01', periodEnd: '2026-11-30' } as any);

    const data = prisma.payrollRecord.create.mock.calls[0][0].data;
    expect(data.allowances).toBeUndefined();
    expect(data.grossPay).toBe(200000);
    expect(prisma.staffCommission.updateMany).not.toHaveBeenCalled();
  });

  it('keeps the Sales Commission line when an admin edits allowances', async () => {
    prisma.payrollRecord.findUnique.mockResolvedValue({
      id: 'pr-1', status: 'DRAFT', baseSalary: 200000, overtime: 0, bonus: 0,
      allowances: { 'Sales Commission': 75000 }, otherDeductions: {},
    });
    prisma.staffCommission.aggregate.mockResolvedValue({ _sum: { amount: 75000 } });
    prisma.payrollRecord.update.mockResolvedValue({});

    await service.update('pr-1', { allowances: { Transport: 10000 } } as any);

    const data = prisma.payrollRecord.update.mock.calls[0][0].data;
    expect(data.allowances).toEqual({ Transport: 10000, 'Sales Commission': 75000 });
    expect(data.grossPay).toBe(285000);
  });
});
