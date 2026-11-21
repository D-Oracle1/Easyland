import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { GeneratePayrollDto, UpdatePayrollDto, ApprovePayrollDto, PayrollQueryDto } from '../dto/payroll.dto';
import { PayrollStatus } from '@prisma/client';
import { SettingsService } from '../../settings/settings.service';
import { NotificationService } from '../../notification/notification.service';

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly notificationService: NotificationService,
  ) {}

  private readonly DEFAULT_TAX_RATE = 0.075; // fallback 7.5% PAYE
  private readonly DEFAULT_PENSION_RATE = 0.08; // fallback 8% Pension

  /** Payslip allowance line that carries commission from staff personal sales. */
  static readonly COMMISSION_KEY = 'Sales Commission';

  /** Unpaid staff commission earned on or before the period end (cancelled sales excluded). */
  private async findUnpaidCommissions(staffProfileId: string, periodEnd: Date) {
    const endOfPeriod = new Date(periodEnd);
    endOfPeriod.setUTCHours(23, 59, 59, 999);
    return this.prisma.staffCommission.findMany({
      where: {
        staffProfileId,
        payrollRecordId: null,
        earnedAt: { lte: endOfPeriod },
        sale: { status: { not: 'CANCELLED' } },
      },
      select: { id: true, amount: true },
    });
  }

  /** Total commission already placed on this payroll record. */
  private async linkedCommissionTotal(payrollRecordId: string): Promise<number> {
    const agg = await this.prisma.staffCommission.aggregate({
      where: { payrollRecordId },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  }

  /** Set (or clear) the Sales Commission line in an allowances map. */
  private withCommission(allowances: Record<string, number>, commission: number) {
    const next = { ...allowances };
    delete next[PayrollService.COMMISSION_KEY];
    if (commission > 0) next[PayrollService.COMMISSION_KEY] = commission;
    return next;
  }

  async generate(dto: GeneratePayrollDto) {
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);

    // Load payroll settings (pension/tax toggles and rates)
    const payrollSettings = await this.settingsService.getPayrollSettings();
    const TAX_RATE = payrollSettings.enableTax ? payrollSettings.taxRate : 0;
    const PENSION_RATE = payrollSettings.enablePension ? payrollSettings.pensionRate : 0;

    // Get staff members to generate payroll for
    const where: any = { isActive: true };
    if (dto.departmentIds && dto.departmentIds.length > 0) {
      where.departmentId = { in: dto.departmentIds };
    }

    const staffMembers = await this.prisma.staffProfile.findMany({
      where,
      include: {
        user: {
          select: { firstName: true, lastName: true },
        },
        department: {
          select: { name: true },
        },
      },
    });

    const payrollRecords = [];

    for (const staff of staffMembers) {
      // Check if payroll already exists for this period
      const existing = await this.prisma.payrollRecord.findUnique({
        where: {
          staffProfileId_periodStart_periodEnd: {
            staffProfileId: staff.id,
            periodStart,
            periodEnd,
          },
        },
      });

      if (existing) {
        continue; // Skip if already exists
      }

      // Calculate overtime from attendance
      const attendance = await this.prisma.attendance.findMany({
        where: {
          staffProfileId: staff.id,
          date: {
            gte: periodStart,
            lte: periodEnd,
          },
        },
      });

      const totalOvertime = attendance.reduce((sum, a) => sum + (a.overtime || 0), 0);
      const overtimeAmount = (Number(staff.baseSalary) / 160) * totalOvertime * 1.5; // 1.5x rate for overtime

      // Commission from the staff member's own sales, not yet paid
      const commissions = await this.findUnpaidCommissions(staff.id, periodEnd);
      const commissionTotal = commissions.reduce((sum, c) => sum + Number(c.amount), 0);
      const allowances = this.withCommission({}, commissionTotal);

      // Calculate deductions using settings-configured rates
      const grossPay = Number(staff.baseSalary) + overtimeAmount + commissionTotal;
      const tax = grossPay * TAX_RATE;
      const pension = grossPay * PENSION_RATE;
      const totalDeductions = tax + pension;
      const netPay = grossPay - totalDeductions;

      const payroll = await this.prisma.payrollRecord.create({
        data: {
          staffProfileId: staff.id,
          periodStart,
          periodEnd,
          baseSalary: staff.baseSalary,
          overtime: overtimeAmount,
          bonus: 0,
          ...(commissionTotal > 0 ? { allowances } : {}),
          grossPay,
          tax,
          pension,
          totalDeductions,
          netPay,
          currency: staff.currency,
          status: PayrollStatus.DRAFT,
        },
        include: {
          staffProfile: {
            include: {
              user: {
                select: { firstName: true, lastName: true },
              },
              department: {
                select: { name: true },
              },
            },
          },
        },
      });

      if (commissions.length > 0) {
        await this.prisma.staffCommission.updateMany({
          where: { id: { in: commissions.map((c) => c.id) }, payrollRecordId: null },
          data: { payrollRecordId: payroll.id },
        });
      }

      payrollRecords.push(payroll);
    }

    return {
      generated: payrollRecords.length,
      records: payrollRecords,
    };
  }

  async findAll(query: PayrollQueryDto) {
    const { staffProfileId, departmentId, status, periodStart, periodEnd } = query;
    const pageNum = Math.max(1, parseInt(String(query.page ?? 1), 10) || 1);
    const limitNum = Math.max(1, parseInt(String(query.limit ?? 20), 10) || 20);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (staffProfileId) where.staffProfileId = staffProfileId;
    if (departmentId) where.staffProfile = { departmentId };
    if (status) where.status = status;
    if (periodStart) where.periodStart = { gte: new Date(periodStart) };
    if (periodEnd) where.periodEnd = { lte: new Date(periodEnd) };

    const [records, total] = await Promise.all([
      this.prisma.payrollRecord.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { periodEnd: 'desc' },
        include: {
          staffProfile: {
            include: {
              user: {
                select: { firstName: true, lastName: true, avatar: true },
              },
              department: {
                select: { name: true },
              },
            },
          },
        },
      }),
      this.prisma.payrollRecord.count({ where }),
    ]);

    return {
      data: records,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  async findById(id: string) {
    const record = await this.prisma.payrollRecord.findUnique({
      where: { id },
      include: {
        staffProfile: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
            department: true,
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Payroll record not found');
    }

    return record;
  }

  async update(id: string, dto: UpdatePayrollDto) {
    const record = await this.prisma.payrollRecord.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException('Payroll record not found');
    }

    if (record.status === PayrollStatus.PAID) {
      throw new BadRequestException('Cannot update paid payroll');
    }

    // Recalculate totals
    const overtime = dto.overtime ?? Number(record.overtime);
    const bonus = dto.bonus ?? Number(record.bonus);
    // The Sales Commission line always reflects the commission linked to this payslip
    const allowances = this.withCommission(
      dto.allowances || (record.allowances as Record<string, number>) || {},
      await this.linkedCommissionTotal(id),
    );
    const otherDeductions = dto.otherDeductions || (record.otherDeductions as Record<string, number>) || {};

    const totalAllowances = Object.values(allowances).reduce((sum, val) => sum + val, 0);
    const totalOtherDeductions = Object.values(otherDeductions).reduce((sum, val) => sum + val, 0);

    const payrollSettings = await this.settingsService.getPayrollSettings();
    const TAX_RATE = payrollSettings.enableTax ? payrollSettings.taxRate : 0;
    const PENSION_RATE = payrollSettings.enablePension ? payrollSettings.pensionRate : 0;

    const grossPay = Number(record.baseSalary) + overtime + bonus + totalAllowances;
    const tax = grossPay * TAX_RATE;
    const pension = grossPay * PENSION_RATE;
    const totalDeductions = tax + pension + totalOtherDeductions;
    const netPay = grossPay - totalDeductions;

    return this.prisma.payrollRecord.update({
      where: { id },
      data: {
        overtime,
        bonus,
        allowances,
        grossPay,
        tax,
        pension,
        otherDeductions,
        totalDeductions,
        netPay,
      },
      include: {
        staffProfile: {
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
        },
      },
    });
  }

  async recalculate(id: string) {
    const record = await this.prisma.payrollRecord.findUnique({
      where: { id },
      include: {
        staffProfile: {
          select: { id: true, baseSalary: true, position: true },
        },
      },
    });

    if (!record) throw new NotFoundException('Payroll record not found');
    if (record.status === PayrollStatus.APPROVED || record.status === PayrollStatus.PAID) {
      throw new BadRequestException('Cannot recalculate approved or paid payroll');
    }

    const payrollSettings = await this.settingsService.getPayrollSettings();
    const TAX_RATE = payrollSettings.enableTax ? payrollSettings.taxRate : 0;
    const PENSION_RATE = payrollSettings.enablePension ? payrollSettings.pensionRate : 0;

    // Preserve existing overtime and bonus
    const overtime = Number(record.overtime);
    const bonus = Number(record.bonus);

    // Sum penalty deductions for this staff member in the pay period
    const penalties = await this.prisma.penaltyRecord.findMany({
      where: {
        staffProfileId: record.staffProfileId,
        isApplied: true,
        isWaived: false,
        createdAt: { gte: record.periodStart, lte: record.periodEnd },
      },
      select: { amount: true, type: true, description: true },
    });
    const penaltyTotal = penalties.reduce((sum, p) => sum + Number(p.amount), 0);
    // Include the 1-based index so that penalties with identical type+description
    // prefixes are stored as separate line items rather than overwriting each other.
    const penaltyBreakdown = Object.fromEntries(
      penalties.map((p, i) => [`${p.type}_${i + 1}_${p.description.slice(0, 20)}`, Number(p.amount)]),
    );

    // Resolve active allowances for this staff member's position
    const staffPosition = record.staffProfile.position;
    const allowanceConfigs = await this.prisma.allowanceConfig.findMany({
      where: {
        isActive: true,
        OR: [
          { positionLevels: { isEmpty: true } },
          { positionLevels: { has: staffPosition } },
        ],
      },
    });

    const allowances: Record<string, number> = {};
    let totalAllowances = 0;
    for (const config of allowanceConfigs) {
      const base = Number(record.baseSalary);
      const value =
        config.amountType === 'percentage'
          ? base * (Number(config.amount) / 100)
          : Number(config.amount);
      allowances[config.name] = value;
      totalAllowances += value;
    }

    // Pick up staff commission earned since this payslip was generated
    const newCommissions = await this.findUnpaidCommissions(record.staffProfileId, record.periodEnd);
    if (newCommissions.length > 0) {
      await this.prisma.staffCommission.updateMany({
        where: { id: { in: newCommissions.map((c) => c.id) }, payrollRecordId: null },
        data: { payrollRecordId: record.id },
      });
    }
    const commissionTotal = await this.linkedCommissionTotal(record.id);
    if (commissionTotal > 0) {
      allowances[PayrollService.COMMISSION_KEY] = commissionTotal;
      totalAllowances += commissionTotal;
    }

    const otherDeductions: Record<string, number> = penaltyTotal > 0 ? penaltyBreakdown : {};
    const totalOtherDeductions = penaltyTotal;

    const grossPay = Number(record.baseSalary) + overtime + bonus + totalAllowances;
    const tax = grossPay * TAX_RATE;
    const pension = grossPay * PENSION_RATE;
    const totalDeductions = tax + pension + totalOtherDeductions;
    const netPay = grossPay - totalDeductions;

    return this.prisma.payrollRecord.update({
      where: { id },
      data: {
        allowances,
        otherDeductions,
        grossPay,
        tax,
        pension,
        totalDeductions,
        netPay,
      },
      include: {
        staffProfile: {
          include: {
            user: { select: { firstName: true, lastName: true } },
            department: { select: { name: true } },
          },
        },
      },
    });
  }

  async approve(id: string, approverId: string, dto: ApprovePayrollDto) {
    const record = await this.prisma.payrollRecord.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException('Payroll record not found');
    }

    if (record.status !== PayrollStatus.DRAFT && record.status !== PayrollStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Payroll is not in approvable state');
    }

    return this.prisma.payrollRecord.update({
      where: { id },
      data: {
        status: PayrollStatus.APPROVED,
        approvedBy: approverId,
        approvedAt: new Date(),
        payDate: dto.payDate ? new Date(dto.payDate) : undefined,
      },
    });
  }

  async bulkApprove(ids: string[], approverId: string, payDate?: string) {
    const results = [];

    for (const id of ids) {
      try {
        const result = await this.approve(id, approverId, { payDate });
        results.push({ id, success: true, record: result });
      } catch (error) {
        results.push({ id, success: false, error: error.message });
      }
    }

    return results;
  }

  async markAsPaid(id: string) {
    const record = await this.prisma.payrollRecord.findUnique({
      where: { id },
      include: {
        staffProfile: {
          include: {
            user: { select: { id: true, firstName: true } },
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Payroll record not found');
    }

    if (record.status !== PayrollStatus.APPROVED) {
      throw new BadRequestException('Payroll must be approved before marking as paid');
    }

    const updated = await this.prisma.payrollRecord.update({
      where: { id },
      data: {
        status: PayrollStatus.PAID,
        paidAt: new Date(),
      },
    });

    // Notify the staff member that their salary has been paid
    const staffUserId = record.staffProfile?.user?.id;
    if (staffUserId) {
      try {
        const period = new Date(record.periodEnd).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        await this.notificationService.create({
          userId: staffUserId,
          type: 'GENERAL',
          title: 'Salary Paid',
          message: `Your salary of ${record.currency} ${Number(record.netPay).toLocaleString()} for ${period} has been paid to your account.`,
          priority: 'HIGH',
          link: '/dashboard/staff/payslips',
        });
      } catch {
        // Notification is best-effort — don't fail the payment update
      }
    }

    return updated;
  }

  async getMyPayslips(userId: string) {
    const staffProfile = await this.prisma.staffProfile.findUnique({
      where: { userId },
    });

    if (!staffProfile) {
      throw new NotFoundException('Staff profile not found');
    }

    return this.prisma.payrollRecord.findMany({
      where: {
        staffProfileId: staffProfile.id,
        status: { in: [PayrollStatus.APPROVED, PayrollStatus.PAID] },
      },
      orderBy: { periodEnd: 'desc' },
    });
  }

  async getSummary(query: { periodStart: string; periodEnd: string; departmentId?: string }) {
    const where: any = {
      periodStart: { gte: new Date(query.periodStart) },
      periodEnd: { lte: new Date(query.periodEnd) },
    };

    if (query.departmentId) {
      where.staffProfile = { departmentId: query.departmentId };
    }

    const records = await this.prisma.payrollRecord.findMany({
      where,
      include: {
        staffProfile: {
          include: {
            department: {
              select: { name: true },
            },
          },
        },
      },
    });

    const summary = {
      totalRecords: records.length,
      totalGrossPay: 0,
      totalDeductions: 0,
      totalNetPay: 0,
      totalTax: 0,
      totalPension: 0,
      byStatus: {} as Record<string, number>,
      byDepartment: {} as Record<string, { count: number; total: number }>,
    };

    for (const record of records) {
      summary.totalGrossPay += Number(record.grossPay);
      summary.totalDeductions += Number(record.totalDeductions);
      summary.totalNetPay += Number(record.netPay);
      summary.totalTax += Number(record.tax);
      summary.totalPension += Number(record.pension);

      // By status
      summary.byStatus[record.status] = (summary.byStatus[record.status] || 0) + 1;

      // By department
      const deptName = record.staffProfile.department?.name || 'Unknown';
      if (!summary.byDepartment[deptName]) {
        summary.byDepartment[deptName] = { count: 0, total: 0 };
      }
      summary.byDepartment[deptName].count++;
      summary.byDepartment[deptName].total += Number(record.netPay);
    }

    return summary;
  }
}
