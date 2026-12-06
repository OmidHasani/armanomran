import settlementIndex from './settlement.cjs';
import {Check, Reservation} from './models.js';

// Load only the checks used by this dossier, including payments carried over from a reservation.
export async function dossierSettlement(contract,reservation){
  const origin=contract?.reservationId
    ?await Reservation.findById(contract.reservationId).select('pays').lean():reservation;
  const rows=[...(origin?.pays||[]),...(contract?.movements||[]),...(contract?.inst||[]).flatMap(i=>i.parts||[])];
  const ids=[...new Set(rows.map(r=>r.paymentCheck).filter(Boolean))];
  const checks=ids.length?await Check.find({_id:{$in:ids}}).select('status dueDate').lean():[];
  return settlementIndex(checks,origin?[origin]:[]);
}
