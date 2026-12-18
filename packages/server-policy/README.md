# @teknokomo/mmoomm-server-policy

Authoritative MMOOMM economy, mining, per-room Colyseus and world-control policy. The pure economy policy evaluates market offers, station radius/access, trade limits, cargo mass, mining range, cooldown, capacity and shot results from host-resolved snapshots. Mining shots use the package's existing chunk generator. The room policy owns one ship seat per user, reconnect reservation semantics, validated intent ordering, spawn selection, movement state transitions and Product collision choices. New runtime ships preserve their host-persisted position when it is clear and use Product spawn resolution around that position when a ship, reconnect reservation, static sphere or guard box occupies it. Reconnect reservations remain nonblocking for ongoing movement. Gate transfer and controller lease state machines consume host-resolved snapshots and return deterministic state updates plus compare-and-set commands for a host persistence bridge. Additional pure policies cover reusable production chains/jobs, remote factories, logistics, mission progression, organization roles/storage, pilot skills, exploration, ship integrity and structure placement. The trusted Platformo adapter supplies generic movement and geometry primitives.

## Commands

```bash
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

The package is pure product policy and has no database, authentication or transport implementation. Platformo invokes it through the trusted versioned runtime adapter while retaining infrastructure ownership. Policy calls do not write durable state. The host must resolve current ship ownership and gate/world snapshots, persist returned updates atomically, and re-run commands after compare-and-set conflicts. It must retain controller fencing tokens across restarts so an old writer cannot become current again.

## Gate transfer and controller leases

`transitionMmoommGateTransfer` validates that the acting user owns the ship, the ship is in the source world, each gate belongs to its declared world, and the destination is a different world. Transfer IDs are idempotent: an identical reservation returns the existing record; reusing the ID for different transfer data fails. The legal flow is `reserved → committed → arrived`, with `reserved → cancelled`; recovery cancels an uncommitted reservation or moves a committed transfer to `recovering`, from which arrival can complete.

`transitionMmoommControllerLease` allows one controller at a time for the ship owner. Acquire increments the fencing token, renew retains it, and revoke/expiry clear the lease. `authorizeMmoommControllerWrite` rejects expired leases, other controllers, and stale fencing tokens. The host must compare-and-set the expected snapshot when applying `hostCommands`; these commands are integration intents, not database writes or persistence guarantees.

## Production chains and jobs

The production chain validator checks a bounded recipe DAG, rejects canonical plans above 60,000 serialized characters, orders ready steps deterministically, and allocates item/unit output through eligible ancestor edges under a fixed aggregate flow-work budget. It calculates external inputs and remaining outputs with safe integer policy quanta. Item quantities never use floating point; every item must use one exact unit ID throughout the snapshot and chain. Recipe, owner, facility, and world scopes are checked before a job can reserve stock.

The production transition policy returns immutable snapshots and a revision compare-and-set intent for reserve, start, complete, cancel, and recovery. Each reserved job captures the exact recipe versions used, so later catalog changes do not invalidate existing jobs. Completion cannot precede the chain's summed recipe duration. Reservation expiry and running deadlines are bounded; operation IDs replay identical requests and reject conflicting reuse while their records remain in the bounded ledger, which fails closed when full. The host must atomically persist the returned next snapshot, including its operation ledger, under the expected revision. This policy does not perform persistence and does not guarantee that the host transaction succeeds.

## Order-book policy and runtime command receipts

The order-book policy retains the newest 512 operation outcomes in revision order and compacts older entries as new commands succeed. This is a bounded in-policy replay window; it is not the durable idempotency boundary. Before policy evaluation, the authenticated host must resolve the runtime command receipt by book scope and operation ID. For an existing receipt, it verifies account scope and command fingerprint, returns the stored result for an exact retry, and rejects changed reuse without invoking the policy. This also handles retries whose operation has been compacted out of the policy state. On a receipt miss, the host evaluates the command and atomically persists the new durable runtime receipt, order-book snapshot, and escrow effects under the expected revision. After a compare-and-set conflict, it reloads state and checks the receipt again before re-evaluating. The host must retain receipts for the supported retry lifetime or retain a permanent operation-ID tombstone; a compacted operation ID must never be treated as new solely because it left the policy window.

## Supporting MMOOMM policies

- Mission progression validates versioned mission eligibility, event-derived objectives, deadlines and exact-once reward transitions.
- Organization policies enforce membership roles and scope shared-storage operations to host-resolved organizations.
- Remote-factory and logistics transitions validate facility state, bounded progress, reservations, capacity, cancellation and shipment settlement. Logistics dispatch accepts a validated server policy duration from 1 second to 7 days, snapshots `deliveryAvailableAtMs` on the shipment, and rejects delivery before that time; older in-transit records without the snapshot use the current server setting.
- Pilot-skill policy validates prerequisites, training progress and configured mining/production effects. Exploration validates host-resolved ship position, scan range, cooldown and exact-once discovery. Ship-integrity and structure-placement policies validate repair/damage and world-scoped construction intents.

These functions return deterministic state updates or host commands. Platformo owns identity, permissions, request-scoped database transactions, durable records, idempotency receipts, outbox delivery and realtime transport. Product policy must never receive a general database executor or treat a client-supplied actor, workspace, world position, balance or role as authority.
