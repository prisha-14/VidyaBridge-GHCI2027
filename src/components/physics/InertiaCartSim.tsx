"use client";

import React from "react";
import { PhysicsPlayground } from "@/components/physics/PhysicsPlayground";

export function InertiaCartSim() {
  return <PhysicsPlayground compact initialMass={5} initialPush={30} initialFriction={10} />;
}
