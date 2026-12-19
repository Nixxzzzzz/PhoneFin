import calendar
from dataclasses import dataclass
from datetime import date
from typing import List


def add_months(base_date: date, months: int) -> date:
    month_index = base_date.month - 1 + months
    year = base_date.year + month_index // 12
    month = month_index % 12 + 1
    max_day = calendar.monthrange(year, month)[1]
    day = min(base_date.day, max_day)
    return date(year, month, day)


@dataclass
class InstallmentRow:
    sequence: int
    due_date: date
    principal: float
    interest: float
    fees: float
    amount_due: float
    remaining_balance: float


@dataclass
class EmiCalculationOutput:
    financed_principal: float
    monthly_emi: float
    total_interest: float
    total_payable: float
    rounding_adjustment: float
    schedule: List[InstallmentRow]
    snapshot: dict


def calculate_emi_plan(
    sale_price: float,
    down_payment: float,
    fees: float,
    rate_type: str,
    annual_interest_rate: float,
    tenure_months: int,
    first_due_date: date,
) -> EmiCalculationOutput:
    if tenure_months <= 0:
        raise ValueError("tenure_months must be positive")
    financed_principal = round(sale_price - down_payment, 2)
    if financed_principal <= 0:
        raise ValueError("Financed principal (sale_price - down_payment) must be > 0")

    principal_plus_fees = round(financed_principal + fees, 2)
    schedule: List[InstallmentRow] = []

    if rate_type == "zero_cost":
        base_installment = round(principal_plus_fees / tenure_months, 2)
        rem = principal_plus_fees
        total_paid_check = 0.0
        for idx in range(1, tenure_months + 1):
            due_dt = add_months(first_due_date, idx - 1)
            if idx < tenure_months:
                amt = base_installment
                p_part = round(financed_principal / tenure_months, 2)
                f_part = round(amt - p_part, 2)
            else:
                amt = round(principal_plus_fees - total_paid_check, 2)
                p_part = round(financed_principal - sum(r.principal for r in schedule), 2)
                f_part = round(amt - p_part, 2)
            total_paid_check = round(total_paid_check + amt, 2)
            rem = max(0.0, round(rem - amt, 2))
            schedule.append(
                InstallmentRow(
                    sequence=idx,
                    due_date=due_dt,
                    principal=p_part,
                    interest=0.0,
                    fees=f_part,
                    amount_due=amt,
                    remaining_balance=rem,
                )
            )
        total_interest = 0.0
        monthly_emi = base_installment
        total_payable = round(sum(r.amount_due for r in schedule), 2)
        rounding_adj = round(schedule[-1].amount_due - base_installment, 2)

    elif rate_type == "flat_interest":
        years = tenure_months / 12.0
        total_interest = round(financed_principal * (annual_interest_rate / 100.0) * years, 2)
        total_payable_target = round(principal_plus_fees + total_interest, 2)
        base_emi = round(total_payable_target / tenure_months, 2)
        base_principal = round(financed_principal / tenure_months, 2)
        base_interest = round(total_interest / tenure_months, 2)
        base_fees = round(fees / tenure_months, 2)
        rem = total_payable_target

        for idx in range(1, tenure_months + 1):
            due_dt = add_months(first_due_date, idx - 1)
            if idx < tenure_months:
                p_part = base_principal
                i_part = base_interest
                f_part = base_fees
                amt = round(p_part + i_part + f_part, 2)
            else:
                p_part = round(financed_principal - sum(r.principal for r in schedule), 2)
                i_part = round(total_interest - sum(r.interest for r in schedule), 2)
                f_part = round(fees - sum(r.fees for r in schedule), 2)
                amt = round(p_part + i_part + f_part, 2)
            rem = max(0.0, round(rem - amt, 2))
            schedule.append(
                InstallmentRow(
                    sequence=idx,
                    due_date=due_dt,
                    principal=p_part,
                    interest=i_part,
                    fees=f_part,
                    amount_due=amt,
                    remaining_balance=rem,
                )
            )
        monthly_emi = base_emi
        total_payable = round(sum(r.amount_due for r in schedule), 2)
        rounding_adj = round(schedule[-1].amount_due - base_emi, 2)

    elif rate_type == "reducing_balance":
        monthly_rate = (annual_interest_rate / 100.0) / 12.0
        if monthly_rate == 0:
            base_emi = round(principal_plus_fees / tenure_months, 2)
        else:
            factor = (1 + monthly_rate) ** tenure_months
            base_emi = round((principal_plus_fees * monthly_rate * factor) / (factor - 1), 2)

        rem_principal = financed_principal
        fee_per_inst = round(fees / tenure_months, 2)

        for idx in range(1, tenure_months + 1):
            due_dt = add_months(first_due_date, idx - 1)
            i_part = round(rem_principal * monthly_rate, 2) if monthly_rate > 0 else 0.0
            f_part = (
                fee_per_inst
                if idx < tenure_months
                else round(fees - sum(r.fees for r in schedule), 2)
            )
            if idx < tenure_months:
                p_part = round(base_emi - i_part - f_part, 2)
                if p_part < 0:
                    p_part = 0.0
                amt = round(p_part + i_part + f_part, 2)
            else:
                p_part = round(rem_principal, 2)
                amt = round(p_part + i_part + f_part, 2)

            rem_principal = max(0.0, round(rem_principal - p_part, 2))
            schedule.append(
                InstallmentRow(
                    sequence=idx,
                    due_date=due_dt,
                    principal=p_part,
                    interest=i_part,
                    fees=f_part,
                    amount_due=amt,
                    remaining_balance=rem_principal,
                )
            )
        monthly_emi = base_emi
        total_interest = round(sum(r.interest for r in schedule), 2)
        total_payable = round(sum(r.amount_due for r in schedule), 2)
        rounding_adj = round(schedule[-1].amount_due - base_emi, 2)
    else:
        raise ValueError(f"Unsupported rate_type: {rate_type}")

    snapshot = {
        "sale_price": sale_price,
        "down_payment": down_payment,
        "financed_principal": financed_principal,
        "fees": fees,
        "rate_type": rate_type,
        "annual_interest_rate": annual_interest_rate,
        "tenure_months": tenure_months,
        "first_due_date": first_due_date.isoformat(),
        "monthly_emi": monthly_emi,
        "total_interest": total_interest,
        "total_payable": total_payable,
        "rounding_adjustment": rounding_adj,
    }
    return EmiCalculationOutput(
        financed_principal=financed_principal,
        monthly_emi=monthly_emi,
        total_interest=total_interest,
        total_payable=total_payable,
        rounding_adjustment=rounding_adj,
        schedule=schedule,
        snapshot=snapshot,
    )
