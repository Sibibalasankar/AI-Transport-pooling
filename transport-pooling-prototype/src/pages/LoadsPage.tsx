import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import { EditIcon, TrashIcon } from "../components/ActionIcons";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { CargoCategory, LoadRequest } from "../models";
import { formatDate, formatMoney, getFutureDateInputValue } from "../utils/format";
import { readImageAsDataUrl } from "../utils/image";

export default function LoadsPage() {
  const {
    currentFarmer,
    activeRole,
    loadRequests,
    users,
    createLoad,
    updateLoad,
    updateLoadStatus,
    deleteLoad,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [editingLoad, setEditingLoad] = useState<LoadRequest | null>(null);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [suggestingPrice, setSuggestingPrice] = useState(false);
  const [detectingProduce, setDetectingProduce] = useState(false);
  const [producePhotoDraft, setProducePhotoDraft] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isModalOpen = showForm || Boolean(editingLoad);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isModalOpen && !dialog.open) {
      setBudgetDraft(editingLoad ? String(editingLoad.budget) : "");
      dialog.showModal();
    }
    if (!isModalOpen && dialog.open) dialog.close();
  }, [editingLoad, isModalOpen]);

  async function handleSuggestPrice() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const pickup = String(data.get("pickup") ?? "").trim();
    const destination = String(data.get("destination") ?? "").trim();
    const cargoCategory = String(data.get("cargoCategory") ?? "vegetables");
    const weightKg = Number(data.get("weightKg") ?? 0);

    if (!pickup || !destination || !weightKg || weightKg < 1) {
      showToast("Enter pickup, destination, and weight first.", "error");
      return;
    }

    setSuggestingPrice(true);
    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
      const res = await fetch(`${apiBase}/ai/suggest-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickup, destination, cargoCategory, weightKg }),
      });
      const body = (await res.json()) as {
        recommendedPrice?: number;
        reasoning?: string;
        error?: string;
      };
      if (!res.ok || !body.recommendedPrice) {
        throw new Error(body.error ?? "Could not estimate price.");
      }
      setBudgetDraft(String(body.recommendedPrice));
      showToast(
        `AI suggested ₹${body.recommendedPrice.toLocaleString("en-IN")} · ${body.reasoning}`,
        "success",
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not estimate price.",
        "error",
      );
    } finally {
      setSuggestingPrice(false);
    }
  }

  function closeModal() {
    setShowForm(false);
    setEditingLoad(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const cargoCategory = data.get("cargoCategory") as CargoCategory;
    const weightKg = Number(data.get("weightKg"));
    const budget = Number(data.get("budget"));

    const payload = {
      pickup: String(data.get("pickup")).trim(),
      destination: String(data.get("destination")).trim(),
      cargoCategory,
      cargoLabel: String(data.get("cargoLabel")).trim(),
      weightKg,
      requestedDate: new Date(`${data.get("requestedDate")}T12:00:00`).toISOString(),
      budget,
    };

    try {
      if (editingLoad) {
        await updateLoad(editingLoad.id, payload);
        showToast("Load request updated.", "success");
      } else {
        await createLoad(payload);
        showToast("Load request saved.", "success");
      }
      form.reset();
      closeModal();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not save this load.",
        "error",
      );
    }
  }

  const filteredLoads = loadRequests.filter((load) => {
    const statusOk = !statusFilter || load.status === statusFilter;
    const categoryOk = !categoryFilter || load.cargoCategory === categoryFilter;
    return statusOk && categoryOk;
  });

  const sortedLoads =
    activeRole === "driver"
      ? [...filteredLoads].sort((a, b) => {
          if (a.status === "open" && b.status !== "open") return -1;
          if (a.status !== "open" && b.status === "open") return 1;
          return 0;
        })
      : filteredLoads;

  async function handleDriverStatusChange(
    loadId: string,
    status: "matched" | "in_transit" | "delivered" | "cancelled",
  ) {
    try {
      await updateLoadStatus(loadId, status);
      showToast(`Load updated to ${status.replace("_", " ")}.`, "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not update load status.",
        "error",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            {activeRole === "driver" ? "Available cargo" : "Farmer requests"}
          </p>
          <h1>
            {activeRole === "driver"
              ? t("loads.driverTitle")
              : t("loads.farmerTitle")}
          </h1>
          <p className="intro-copy">
            {activeRole === "driver"
              ? t("loads.driverIntro")
              : t("loads.farmerIntro")}
          </p>
        </div>
        {activeRole === "farmer" && (
          <button
            className="button"
            type="button"
            onClick={() => setShowForm((value) => !value)}
          >
            {showForm ? t("action.closeForm") : t("loads.postLoad")}
          </button>
        )}
      </div>

      {activeRole === "farmer" && isModalOpen && (
        <dialog
          aria-labelledby="load-form-title"
          className="profile-modal"
          onCancel={(event) => {
            event.preventDefault();
            closeModal();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
          ref={dialogRef}
        >
          <div className="profile-modal-header">
            <div>
              <p className="eyebrow">
                {editingLoad ? "Edit request" : "New request"}
              </p>
              <h2 id="load-form-title">
                {editingLoad ? "Update load details" : "What do you need to move?"}
              </h2>
            </div>
            <button
              aria-label="Close load form"
              className="profile-modal-close"
              onClick={closeModal}
              type="button"
            >
              ×
            </button>
          </div>
          <form
            className="data-form"
            key={editingLoad?.id ?? "new-load"}
            onSubmit={handleSubmit}
            ref={formRef}
          >
            <div className="field">
              <label htmlFor="load-pickup">Pickup area</label>
              <input
                defaultValue={editingLoad?.pickup ?? ""}
                id="load-pickup"
                name="pickup"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="load-destination">Destination</label>
              <input
                defaultValue={editingLoad?.destination ?? ""}
                id="load-destination"
                name="destination"
                required
              />
            </div>
            <div className="field">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <label htmlFor="load-produce-photo" style={{ marginBottom: 0 }}>
                  Produce photo (optional · AI auto-fill)
                </label>
                {producePhotoDraft && (
                  <button
                    className="text-button"
                    disabled={detectingProduce}
                    style={{ fontSize: 12 }}
                    type="button"
                    onClick={async () => {
                      setDetectingProduce(true);
                      try {
                        const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
                        const res = await fetch(`${baseUrl}/api/ai/inspect-photo`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            imageDataUrl: producePhotoDraft,
                            kind: "produce",
                          }),
                        });
                        if (!res.ok) throw new Error("Could not analyze produce photo.");
                        const data = (await res.json()) as {
                          cargoLabel?: string;
                          cargoCategory?: CargoCategory;
                          summary?: string;
                        };
                        if (formRef.current) {
                          const labelInput = formRef.current.elements.namedItem("cargoLabel") as HTMLInputElement | null;
                          const catSelect = formRef.current.elements.namedItem("cargoCategory") as HTMLSelectElement | null;
                          if (labelInput && data.cargoLabel) labelInput.value = data.cargoLabel;
                          if (catSelect && data.cargoCategory) catSelect.value = data.cargoCategory;
                        }
                        showToast(data.summary ?? "Produce details detected.", "success");
                      } catch (err) {
                        showToast(
                          err instanceof Error ? err.message : "Could not analyze produce photo.",
                          "error",
                        );
                      } finally {
                        setDetectingProduce(false);
                      }
                    }}
                  >
                    {detectingProduce ? "Detecting…" : "✨ AI Detect"}
                  </button>
                )}
              </div>
              <input
                accept="image/*"
                id="load-produce-photo"
                type="file"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const url = await readImageAsDataUrl(file, 480);
                    setProducePhotoDraft(url);
                  } catch {
                    showToast("Could not read image.", "error");
                  }
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="load-cargo-label">Produce</label>
              <input
                defaultValue={editingLoad?.cargoLabel ?? ""}
                id="load-cargo-label"
                name="cargoLabel"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="load-category">Cargo category</label>
              <select
                defaultValue={editingLoad?.cargoCategory ?? "vegetables"}
                id="load-category"
                name="cargoCategory"
                required
              >
                <option value="vegetables">Vegetables</option>
                <option value="grains">Grains</option>
                <option value="fruit">Fruit</option>
                <option value="mixed">Mixed produce</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="load-weight">Approx. weight (kg)</label>
              <input
                defaultValue={editingLoad?.weightKg ?? ""}
                id="load-weight"
                name="weightKg"
                type="number"
                min="1"
                required
              />
            </div>
            <div className="field">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <label htmlFor="load-budget" style={{ marginBottom: 0 }}>
                  Budget estimate (₹)
                </label>
                <button
                  className="text-button"
                  disabled={suggestingPrice}
                  onClick={() => void handleSuggestPrice()}
                  style={{ fontSize: 12 }}
                  type="button"
                >
                  {suggestingPrice ? "Estimating…" : "✨ AI Suggest"}
                </button>
              </div>
              <input
                id="load-budget"
                name="budget"
                type="number"
                min="0"
                onChange={(event) => setBudgetDraft(event.target.value)}
                required
                style={{ marginTop: 8 }}
                value={budgetDraft}
              />
            </div>
            <div className="field">
              <label htmlFor="load-date">Preferred date</label>
              <input
                defaultValue={
                  editingLoad
                    ? editingLoad.requestedDate.slice(0, 10)
                    : getFutureDateInputValue(1)
                }
                id="load-date"
                name="requestedDate"
                type="date"
                min={editingLoad ? undefined : getFutureDateInputValue(0)}
                required
              />
            </div>
            <p className="form-owner">
              Request for {currentFarmer.farmName} · {currentFarmer.homeRegion}
            </p>
            <div className="form-actions">
              <button
                className="button button--quiet"
                type="button"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button className="button" type="submit">
                {editingLoad ? "Save changes" : "Add load"}
              </button>
            </div>
          </form>
        </dialog>
      )}

      <div className="section-title-row">
        <h2>
          {activeRole === "driver" ? "Available products" : "Load requests"}
        </h2>
        <div className="role-action-row">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">{t("loads.allStatuses")}</option>
            <option value="open">{t("status.open")}</option>
            <option value="matched">{t("status.matched")}</option>
            <option value="in_transit">{t("status.in_transit")}</option>
            <option value="delivered">{t("status.delivered")}</option>
            <option value="cancelled">{t("status.cancelled")}</option>
          </select>
          <select
            aria-label="Filter by cargo category"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="">{t("loads.allCategories")}</option>
            <option value="vegetables">{t("cargo.vegetables")}</option>
            <option value="grains">{t("cargo.grains")}</option>
            <option value="fruit">{t("cargo.fruit")}</option>
            <option value="mixed">{t("cargo.mixed")}</option>
          </select>
          <span className="results-count">{sortedLoads.length} showing</span>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Produce</th>
              <th scope="col">Route</th>
              <th scope="col">Weight</th>
              <th scope="col">Preferred date</th>
              <th scope="col">Budget</th>
              <th scope="col">Status</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {sortedLoads.map((load) => {
              const farmer = users.find((user) => user.id === load.farmerId);
              return (
                <tr key={load.id}>
                  <td>
                    <strong>{load.cargoLabel}</strong>
                    <span className="table-subtext">
                      {load.cargoCategory}
                      {activeRole === "driver" && farmer
                        ? ` · ${farmer.name}`
                        : ""}
                    </span>
                  </td>
                  <td>
                    {load.pickup} <span aria-hidden="true">→</span>{" "}
                    {load.destination}
                  </td>
                  <td>{load.weightKg.toLocaleString("en-IN")} kg</td>
                  <td>{formatDate(load.requestedDate)}</td>
                  <td>{formatMoney(load.budget)}</td>
                  <td>
                    <StatusPill status={load.status} />
                  </td>
                  <td>
                    {activeRole === "farmer" && (
                      <div className="role-action-row" style={{ marginTop: 0 }}>
                        {load.status === "open" && (
                          <>
                            <button
                              aria-label={`Edit ${load.cargoLabel}`}
                              className="icon-button"
                              title="Edit"
                              type="button"
                              onClick={() => setEditingLoad(load)}
                            >
                              <EditIcon />
                            </button>
                            <button
                              className="button button--quiet"
                              type="button"
                              onClick={() =>
                                void handleDriverStatusChange(load.id, "cancelled")
                              }
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {(load.status === "open" ||
                          load.status === "cancelled") && (
                          <button
                            aria-label={`Delete ${load.cargoLabel}`}
                            className="icon-button icon-button--danger"
                            title="Delete"
                            type="button"
                            onClick={() =>
                              void deleteLoad(load.id)
                                .then(() => showToast("Load deleted.", "success"))
                                .catch((error) =>
                                  showToast(
                                    error instanceof Error
                                      ? error.message
                                      : "Could not delete load.",
                                    "error",
                                  ),
                                )
                            }
                          >
                            <TrashIcon />
                          </button>
                        )}
                        {load.status === "in_transit" && (
                          <Link
                            className="button button--quiet"
                            to={`/tracking/${load.id}`}
                          >
                            Track
                          </Link>
                        )}
                      </div>
                    )}
                    {activeRole === "driver" && (
                      <div className="role-action-row" style={{ marginTop: 0 }}>
                        {load.status === "open" && (
                          <button
                            className="button button--quiet"
                            type="button"
                            onClick={() =>
                              void handleDriverStatusChange(load.id, "matched")
                            }
                          >
                            {t("loads.pickUp")}
                          </button>
                        )}
                        {load.status === "matched" && (
                          <button
                            className="button button--quiet"
                            type="button"
                            onClick={() =>
                              void handleDriverStatusChange(load.id, "in_transit")
                            }
                          >
                            {t("loads.startTransit")}
                          </button>
                        )}
                        {load.status === "in_transit" && (
                          <button
                            className="button button--quiet"
                            type="button"
                            onClick={() =>
                              void handleDriverStatusChange(load.id, "delivered")
                            }
                          >
                            {t("loads.deliver")}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="prototype-note">
        Load requests are saved to the shared Fieldfare database.
      </p>
    </div>
  );
}
