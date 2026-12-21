"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useSiteData } from "@/components/content";
import {
  transferVehicleOptions,
  type TransferVehicle,
} from "./transfer-options";

const VehicleSelectionContext = createContext({
  vehicle: "4cho" as TransferVehicle,
  selectVehicle: (_vehicle: TransferVehicle) => {},
});

export function TransfersVehicleSelection({
  children,
  guests = 2,
}: {
  children: ReactNode;
  guests?: number;
}) {
  const options = transferVehicleOptions(useSiteData().transferVehicleTypes);
  const [vehicle, selectVehicle] = useState<TransferVehicle>(
    () =>
      options.find((o) => o.maxGuests >= guests)?.id ??
      options.at(-1)?.id ??
      "4cho",
  );
  return (
    <VehicleSelectionContext.Provider value={{ vehicle, selectVehicle }}>
      {children}
    </VehicleSelectionContext.Provider>
  );
}

export function useTransferVehicle() {
  return useContext(VehicleSelectionContext);
}
