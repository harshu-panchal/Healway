import AccountActions from "../../../components/AccountActions";
import ChangePasswordCard from "../../../components/ChangePasswordCard";
import { confirmDialog } from '../../../utils/dialog'
import { openFileViewer } from "../../../utils/fileViewer";
import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  getDoctorProfile,
  updateDoctorProfile,
  updateDoctorPassword,
  getSupportTickets,
  getServices,
  getStates,
  getCitiesByState,
  uploadProfileImage,
  uploadSignature,
} from "../doctor-services/doctorService";
import { useToast } from "../../../contexts/ToastContext";
import { getAuthToken, getFileUrl } from "../../../utils/apiClient";
import { initSocket } from "../../../utils/socketClient";
import { useKeyboardOpen } from "../../../hooks/useKeyboardOpen";
import { DOCUMENT_ACCEPT, isDocumentFile, shrinkImage } from '../../../utils/imagePicker'
import ApprovalSubmission from '../doctor-components/ApprovalSubmission'
import FollowStats from "../doctor-components/FollowStats";
import ImagePicker from '../../../components/ImagePicker'
import ShareReferralCard from '../../../components/ShareReferralCard'
import SearchableSelect from '../../../components/SearchableSelect'
import { isInPersonService } from '../../../utils/inPersonServices'
import { isCentreSpecialization, isCentreType } from '../../../utils/providerTypes'

import {
  IoPersonOutline,
  IoArrowBackOutline,
  IoMailOutline,
  IoCallOutline,
  IoLocationOutline,
  IoMedicalOutline,
  IoEyeOutline ,
  IoDownloadOutline ,
  IoLogOutOutline,
  IoCreateOutline,
  IoCheckmarkCircleOutline,
  IoCloseOutline,
  IoCameraOutline,
  IoChevronDownOutline,
  IoChevronUpOutline,
  IoSchoolOutline,
  IoLanguageOutline,
  IoTimeOutline,
  IoDocumentTextOutline,
  IoBriefcaseOutline,
  IoAddOutline,
  IoTrashOutline,
  IoShieldCheckmarkOutline,
  IoHelpCircleOutline,
  IoImageOutline,
  IoPowerOutline,
  IoCopyOutline,
} from "react-icons/io5";

// Mock data removed - using real backend data now

// Utility function to normalize image URLs (using global helper)
const normalizeImageUrl = (url) => getFileUrl(url) || "";



// Utility function to convert 24-hour time to 12-hour format with AM/PM
const formatTimeTo12Hour = (time24) => {
  if (!time24) return "";

  // If already in 12-hour format (contains AM/PM), return as is
  if (time24.toString().includes("AM") || time24.toString().includes("PM")) {
    return time24;
  }

  // Handle time format like "17:00" or "17:00:00"
  const timeStr = time24.toString().trim();
  const [hours, minutes] = timeStr.split(":").map(Number);

  if (isNaN(hours) || isNaN(minutes)) return time24;

  const period = hours >= 12 ? "PM" : "AM";
  const hours12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  const minutesStr = minutes.toString().padStart(2, "0");

  return `${hours12}:${minutesStr} ${period}`;
};

// Utility function to convert 12-hour format to 24-hour format for time inputs
const convert12HourTo24Hour = (time12) => {
  if (!time12) return "";

  // If already in 24-hour format (no AM/PM), return as is
  if (!time12.toString().includes("AM") && !time12.toString().includes("PM")) {
    return time12;
  }

  const timeStr = time12.toString().trim();
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);

  if (!match) return time12;

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = match[3].toUpperCase();

  if (period === "PM" && hours !== 12) {
    hours += 12;
  } else if (period === "AM" && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, "0")}:${minutes}`;
};

// Sections shown in the desktop sidebar menu
const PROFILE_SECTIONS = [
  { id: "personal", label: "Personal Information", title: "Doctor Personal Information", description: "Your name, contact details and gender", icon: IoPersonOutline, editable: true },
  { id: "professional", label: "Professional Details", title: "Professional Details", description: "Specialization, fees, education and services", icon: IoBriefcaseOutline, editable: true },
  { id: "clinic", label: "Clinic Information", title: "Clinic Information", description: "Clinic name, address and photos", icon: IoLocationOutline, editable: true },
  { id: "timings", label: "Sessions & Timings", title: "Sessions & Timings", description: "Availability days, time slots and consultation duration", icon: IoTimeOutline, editable: true },
  { id: "kyc", label: "KYC & Verification", title: "KYC & Verification", description: "Your account verification status", icon: IoShieldCheckmarkOutline, editable: false },
  { id: "documents", label: "Documents", title: "Uploaded Documents", description: "Verification documents as PDF or images", icon: IoDocumentTextOutline, editable: true },
  { id: "support", label: "Support History", title: "Support History", description: "Your support requests and admin replies", icon: IoHelpCircleOutline, editable: false },
];

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const SLOT_PERIODS = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon / Evening" },
];

// "period" is set while editing; saved slots are grouped by their start time
const getSlotPeriod = (slot) =>
  slot.period || (slot.startTime && slot.startTime >= "12:00" ? "afternoon" : "morning");

// 15 minute steps between two times, as "HH:MM"
const timeRange = (from, to) => {
  const options = [];
  for (let minutes = from * 60; minutes <= to * 60; minutes += 15) {
    options.push(
      `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`,
    );
  }
  return options;
};

const TIME_OPTIONS = {
  morning: { startTime: timeRange(5, 11.75), endTime: timeRange(5.25, 15) },
  afternoon: { startTime: timeRange(12, 23.5), endTime: timeRange(12.25, 23.75) },
};

// Clinic visit timings, split into morning and afternoon for each day
const ClinicTimings = ({ isEditing, selectedDays, daySlots, onChange }) => {
  const orderedDays = WEEK_DAYS.filter((day) => selectedDays.includes(day));
  const slotsFor = (day) => daySlots.find((item) => item.day === day)?.slots || [];
  const withDay = (list, day, slots) => [
    ...list.filter((item) => item.day !== day),
    { day, slots },
  ];

  const toggleDay = (day) =>
    onChange(
      selectedDays.includes(day)
        ? selectedDays.filter((item) => item !== day)
        : [...selectedDays, day],
      daySlots,
    );

  const setTime = (day, period, field, value) => {
    const slots = slotsFor(day).map((slot) => ({ ...slot, period: getSlotPeriod(slot) }));
    const index = slots.findIndex((slot) => slot.period === period);
    if (index === -1) {
      slots.push({ startTime: "", endTime: "", isFree: false, period, [field]: value });
    } else {
      slots[index] = { ...slots[index], [field]: value };
    }
    onChange(selectedDays, withDay(daySlots, day, slots));
  };

  // Update a specific existing slot (days may have more than one per period)
  const setSlotTime = (day, slotIndex, field, value) =>
    onChange(
      selectedDays,
      withDay(
        daySlots,
        day,
        slotsFor(day).map((slot, i) =>
          i === slotIndex ? { ...slot, period: getSlotPeriod(slot), [field]: value } : slot,
        ),
      ),
    );

  const removeSlot = (day, slotIndex) =>
    onChange(
      selectedDays,
      withDay(daySlots, day, slotsFor(day).filter((_, i) => i !== slotIndex)),
    );

  const copyToAll = (sourceDay) =>
    onChange(
      selectedDays,
      selectedDays.reduce(
        (list, day) => withDay(list, day, slotsFor(sourceDay).map((slot) => ({ ...slot }))),
        daySlots,
      ),
    );

  const inputClass =
    "min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div>
      <h3 className="text-base font-bold text-slate-900">Clinic Visit Timings</h3>
      <p className="mb-4 mt-1 text-sm text-slate-500">
        {isEditing
          ? "Select the days you see patients, then enter morning and afternoon timings."
          : "These timings are shown on your profile to users."}
      </p>

      {isEditing && (
        <div className="mb-4 flex flex-wrap gap-2">
          {WEEK_DAYS.map((day) => (
            <button
              key={day}
              type="button"
              aria-pressed={selectedDays.includes(day)}
              onClick={() => toggleDay(day)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${selectedDays.includes(day)
                ? "border-primary bg-primary text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-primary/50"
                }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>
      )}

      {orderedDays.length === 0 && (
        <p className="rounded-xl border-2 border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
          {isEditing ? "Select at least one day to add timings" : "No timings set"}
        </p>
      )}

      <div className="space-y-3">
        {orderedDays.map((day, dayIndex) => (
          <div key={day} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="text-base font-bold text-slate-900">{day}</h4>
              {isEditing && dayIndex === 0 && orderedDays.length > 1 && (
                <button
                  type="button"
                  onClick={() => copyToAll(day)}
                  className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  <IoCopyOutline className="h-4 w-4" />
                  Copy to all days
                </button>
              )}
            </div>
            <div className="grid gap-3 xl:grid-cols-2">
              {SLOT_PERIODS.map((period) => {
                const entries = slotsFor(day)
                  .map((slot, index) => ({ slot, index }))
                  .filter(({ slot }) => getSlotPeriod(slot) === period.id);

                return (
                  <div key={period.id} className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="mb-2 text-sm font-semibold text-slate-600">{period.label}</p>
                    {isEditing ? (
                      <div className="space-y-2">
                        {(entries.length ? entries : [{ slot: {}, index: -1 }]).map(({ slot, index }, row) => (
                          <div key={row} className="flex items-center gap-2">
                            {["startTime", "endTime"].map((field) => (
                              <select
                                key={field}
                                aria-label={`${day} ${period.label} ${field === "startTime" ? "start" : "end"} time`}
                                value={slot[field] || ""}
                                onChange={(e) =>
                                  index === -1
                                    ? setTime(day, period.id, field, e.target.value)
                                    : setSlotTime(day, index, field, e.target.value)
                                }
                                className={inputClass}
                              >
                                <option value="">
                                  {field === "startTime" ? "From" : "To"}
                                </option>
                                {/* keep a previously saved time that is not on the 15 minute grid */}
                                {slot[field] && !TIME_OPTIONS[period.id][field].includes(slot[field]) && (
                                  <option value={slot[field]}>{formatTimeTo12Hour(slot[field])}</option>
                                )}
                                {TIME_OPTIONS[period.id][field].map((time) => (
                                  <option key={time} value={time}>
                                    {formatTimeTo12Hour(time)}
                                  </option>
                                ))}
                              </select>
                            ))}
                            <button
                              type="button"
                              aria-label={`Clear ${day} ${period.label} timing`}
                              disabled={index === -1}
                              onClick={() => removeSlot(day, index)}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:invisible"
                            >
                              <IoTrashOutline className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : entries.length ? (
                      entries.map(({ slot, index }) => (
                        <p key={index} className="text-base font-bold text-slate-900">
                          {formatTimeTo12Hour(slot.startTime)} - {formatTimeTo12Hour(slot.endTime)}
                        </p>
                      ))
                    ) : (
                      <p className="text-sm text-slate-400">Not available</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const DESKTOP_QUERY = "(min-width: 1024px)";

const DoctorProfile = () => {
  const location = useLocation();
  const toast = useToast();

  const handleViewDocument = (fileUrl, fileName) =>
    openFileViewer(normalizeImageUrl(fileUrl), fileName);

  const handleDownload = async (fileUrl, fileName) => {
    try {
      const normalizedUrl = normalizeImageUrl(fileUrl);
      if (!normalizedUrl) return;

      const downloadUrl = normalizedUrl;

      try {
        const response = await fetch(downloadUrl, { mode: "cors" });
        if (response.ok) {
          const blob = await response.blob();
          const blobUrl = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = fileName || "document.pdf";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(blobUrl);
          return;
        }
      } catch (err) {
        console.warn("Blob download failed (CORS), falling back to open", err);
      }

      window.open(downloadUrl, "_blank");
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download document");
    }
  };

  const isDashboardPage =
    location.pathname === "/doctor/dashboard" ||
    location.pathname === "/doctor/";

  const [isEditing, setIsEditing] = useState(false);
  const [selectedSection, setActiveSection] = useState(null);
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );
  // Desktop always shows one section; mobile accordions can all be closed
  const activeSection = selectedSection || (isDesktop ? "personal" : null);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event) => setIsDesktop(event.matches);
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedVersion, setSavedVersion] = useState(0);
  const languageInputRef = useRef(null);
  const servicesDropdownRef = useRef(null);
  const [availableServices, setAvailableServices] = useState([]);
  const [serviceSearchTerm, setServiceSearchTerm] = useState("");
  const [showServicesDropdown, setShowServicesDropdown] = useState(false);
  // Store stable averageConsultationMinutes value to prevent it from changing unexpectedly
  const [
    stableAverageConsultationMinutes,
    setStableAverageConsultationMinutes,
  ] = useState(20);

  // Initialize with empty/default data
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    gender: "",
    profileImage: "",
    specialization: "",
    licenseNumber: "",
    experienceYears: 0,
    qualification: "",
    bio: "",
    fees: {
      inPerson: { original: 0, discount: 0, final: 0, selectedDays: [] },
      videoCall: { original: 0, discount: 0, final: 0, selectedDays: [] },
      voiceCall: { original: 0, discount: 0, final: 0, selectedDays: [] },
      homeVisit: { original: 0, discount: 0, final: 0, selectedDays: [] },
      followUp: 0,
    },
    // Keep top-level for internal logic if needed, but primary source is now fees object
    original_fees: 0,
    discount_amount: 0,
    consultationFee: 0,
    education: [],
    languages: [],
    services: [],
    consultationModes: [],
    clinicDetails: {
      name: "",
      address: {
        line1: "",
        line2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "",
      },
    },
    availability: [],
    availabilitySlots: {
      inPerson: [], // Array of { day, slots: [] }
      videoCall: [],
      voiceCall: [],
      homeVisit: [],
      inPersonSelectedDays: [],
      videoCallSelectedDays: [],
      voiceCallSelectedDays: [],
      homeVisitSelectedDays: [],
      callVideo: { startTime: "", endTime: "" },
      selectedDays: [],
    },
    averageConsultationMinutes: 20,
    documents: [],
    digitalSignature: {
      imageUrl: "",
      uploadedAt: null,
    },
    status: "pending",
    isActive: true,
    hasPassword: false,
  });

  const [referralInfo, setReferralInfo] = useState({ code: "", count: 0 });
  const [statesList, setStatesList] = useState([]);
  const [citiesList, setCitiesList] = useState([]);
  const keyboardOpen = useKeyboardOpen();

  useEffect(() => {
    getStates()
      .then((res) => setStatesList(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const stateName = formData.clinicDetails?.address?.state;
    if (!stateName || statesList.length === 0) {
      setCitiesList([]);
      return;
    }
    const selectedState = statesList.find((s) => s.name === stateName);
    if (!selectedState) {
      setCitiesList([]);
      return;
    }
    getCitiesByState(selectedState._id)
      .then((res) => setCitiesList(Array.isArray(res) ? res : []))
      .catch(() => setCitiesList([]));
  }, [formData.clinicDetails?.address?.state, statesList]);

  // Function to normalize doctor data from backend to frontend format
  const normalizeDoctorData = (doctor) => {
    if (!doctor) return null;
    
    return {
      firstName: doctor.firstName || "",
      lastName: doctor.lastName || "",
      hasPassword: Boolean(doctor.hasPassword),
      email: doctor.email || "",
      phone: doctor.phone || "",
      gender: doctor.gender || "",
      profileImage: normalizeImageUrl(
        doctor.profileImage ||
        doctor.documents?.profileImage ||
        "",
      ),
      specialization: doctor.specialization || "",
      licenseNumber: doctor.licenseNumber || "",
      experienceYears: doctor.experienceYears || 0,
      qualification: doctor.qualification || "",
      bio: doctor.bio || "",
      fees: doctor.fees
        ? {
          inPerson: {
            original:
              doctor.fees.inPerson?.original ||
              doctor.original_fees ||
              0,
            discount:
              doctor.fees.inPerson?.discount ||
              doctor.discount_amount ||
              0,
            final:
              doctor.fees.inPerson?.final ||
              doctor.consultationFee ||
              0,
            codEnabled: !!doctor.fees.inPerson?.codEnabled,
            confirmSlotPercentage:
              doctor.fees.inPerson?.confirmSlotPercentage || 0,
            confirmSlotAmount:
              doctor.fees.inPerson?.confirmSlotAmount || 0,
            selectedDays: Array.isArray(
              doctor.fees.inPerson?.selectedDays,
            )
              ? doctor.fees.inPerson.selectedDays
              : [],
          },
          videoCall: {
            original: doctor.fees.videoCall?.original || 0,
            discount: doctor.fees.videoCall?.discount || 0,
            final: doctor.fees.videoCall?.final || 0,
            selectedDays: Array.isArray(
              doctor.fees.videoCall?.selectedDays,
            )
              ? doctor.fees.videoCall.selectedDays
              : [],
          },
          voiceCall: {
            original: doctor.fees.voiceCall?.original || 0,
            discount: doctor.fees.voiceCall?.discount || 0,
            final: doctor.fees.voiceCall?.final || 0,
            selectedDays: Array.isArray(
              doctor.fees.voiceCall?.selectedDays,
            )
              ? doctor.fees.voiceCall.selectedDays
              : [],
          },
          homeVisit: {
            original: doctor.fees.homeVisit?.original || 0,
            discount: doctor.fees.homeVisit?.discount || 0,
            final: doctor.fees.homeVisit?.final || 0,
            selectedDays: Array.isArray(
              doctor.fees.homeVisit?.selectedDays,
            )
              ? doctor.fees.homeVisit.selectedDays
              : [],
          },
          followUp: doctor.fees.followUp ?? 0,
        }
        : {
          inPerson: {
            original: doctor.original_fees || 0,
            discount: doctor.discount_amount || 0,
            final: doctor.consultationFee || 0,
            codEnabled: false,
            confirmSlotPercentage: 0,
            confirmSlotAmount: 0,
            selectedDays: [],
          },
          videoCall: {
            original: 0,
            discount: 0,
            final: 0,
            selectedDays: [],
          },
          voiceCall: {
            original: 0,
            discount: 0,
            final: 0,
            selectedDays: [],
          },
          homeVisit: {
            original: 0,
            discount: 0,
            final: 0,
            selectedDays: [],
          },
          followUp: 0,
        },
      original_fees: doctor.original_fees || 0,
      discount_amount: doctor.discount_amount || 0,
      consultationFee: doctor.consultationFee || 0,
      education: Array.isArray(doctor.education) ? doctor.education : [],
      languages: Array.isArray(doctor.languages) ? doctor.languages : [],
      services: Array.isArray(doctor.services) ? doctor.services.filter(isInPersonService) : [],
      consultationModes: Array.isArray(doctor.consultationModes)
        ? doctor.consultationModes.map((mode) => {
          if (mode === "video" || mode === "call") return "video_call";
          if (mode === "audio") return "voice_call";
          return mode;
        })
        : [],
      clinicDetails: doctor.clinicDetails || {
        name: "",
        address: {
          line1: "",
          line2: "",
          city: "",
          state: "",
          postalCode: "",
          country: "",
        },
      },
      availability: Array.isArray(doctor.availability)
        ? doctor.availability
        : [],
      availabilitySlots: doctor.availabilitySlots
        ? {
          // Handle inPerson slots
          inPerson: Array.isArray(doctor.availabilitySlots.inPerson) && doctor.availabilitySlots.inPerson.length > 0 && doctor.availabilitySlots.inPerson[0].day
            ? doctor.availabilitySlots.inPerson.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                startTime: convert12HourTo24Hour(slot.startTime) || "",
                endTime: convert12HourTo24Hour(slot.endTime) || "",
                isFree: !!slot.isFree
              })) : []
            }))
            : (Array.isArray(doctor.availabilitySlots?.inPersonSelectedDays) && doctor.availabilitySlots.inPersonSelectedDays.length > 0
              ? doctor.availabilitySlots.inPersonSelectedDays.map(day => ({
                day,
                slots: Array.isArray(doctor.availabilitySlots.inPerson) ? doctor.availabilitySlots.inPerson.map(slot => ({
                  startTime: convert12HourTo24Hour(slot.startTime) || "",
                  endTime: convert12HourTo24Hour(slot.endTime) || "",
                  isFree: !!slot.isFree
                })) : []
              }))
              : (Array.isArray(doctor.availabilitySlots.inPerson) 
                ? [{ day: (Array.isArray(doctor.availabilitySlots.selectedDays) && doctor.availabilitySlots.selectedDays[0]) || "Monday", slots: doctor.availabilitySlots.inPerson.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                    isFree: !!slot.isFree
                  }))}]
                : [])),
          // Handle videoCall slots - fallback to callVideo for backward compatibility
          videoCall: (Array.isArray(doctor.availabilitySlots.videoCall) && doctor.availabilitySlots.videoCall.length > 0 && doctor.availabilitySlots.videoCall[0].day)
            ? doctor.availabilitySlots.videoCall.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                startTime: convert12HourTo24Hour(slot.startTime) || "",
                endTime: convert12HourTo24Hour(slot.endTime) || "",
                isFree: !!slot.isFree
              })) : []
            }))
            : (Array.isArray(doctor.availabilitySlots?.videoCallSelectedDays) && doctor.availabilitySlots.videoCallSelectedDays.length > 0
              ? doctor.availabilitySlots.videoCallSelectedDays.map(day => ({
                day,
                slots: Array.isArray(doctor.availabilitySlots.videoCall) ? doctor.availabilitySlots.videoCall.map(slot => ({
                  startTime: convert12HourTo24Hour(slot.startTime) || "",
                  endTime: convert12HourTo24Hour(slot.endTime) || "",
                  isFree: !!slot.isFree
                })) : []
              }))
              : (doctor.availabilitySlots.callVideo?.startTime 
                ? [{ day: (Array.isArray(doctor.availabilitySlots.selectedDays) && doctor.availabilitySlots.selectedDays[0]) || "Monday", slots: [{
                    startTime: convert12HourTo24Hour(doctor.availabilitySlots.callVideo.startTime) || "",
                    endTime: convert12HourTo24Hour(doctor.availabilitySlots.callVideo.endTime) || "",
                    isFree: false
                  }]}]
                : (Array.isArray(doctor.availabilitySlots.videoCall)
                  ? [{ day: (Array.isArray(doctor.availabilitySlots.selectedDays) && doctor.availabilitySlots.selectedDays[0]) || "Monday", slots: doctor.availabilitySlots.videoCall.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    }))}]
                  : []))),
          // Handle voiceCall slots
          voiceCall: Array.isArray(doctor.availabilitySlots.voiceCall) && doctor.availabilitySlots.voiceCall.length > 0 && doctor.availabilitySlots.voiceCall[0].day
            ? doctor.availabilitySlots.voiceCall.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                startTime: convert12HourTo24Hour(slot.startTime) || "",
                endTime: convert12HourTo24Hour(slot.endTime) || "",
                isFree: !!slot.isFree
              })) : []
            }))
            : (Array.isArray(doctor.availabilitySlots?.voiceCallSelectedDays) && doctor.availabilitySlots.voiceCallSelectedDays.length > 0
              ? doctor.availabilitySlots.voiceCallSelectedDays.map(day => ({
                day,
                slots: Array.isArray(doctor.availabilitySlots.voiceCall) ? doctor.availabilitySlots.voiceCall.map(slot => ({
                  startTime: convert12HourTo24Hour(slot.startTime) || "",
                  endTime: convert12HourTo24Hour(slot.endTime) || "",
                  isFree: !!slot.isFree
                })) : []
              }))
              : (Array.isArray(doctor.availabilitySlots.voiceCall)
                ? [{ day: (Array.isArray(doctor.availabilitySlots.selectedDays) && doctor.availabilitySlots.selectedDays[0]) || "Monday", slots: doctor.availabilitySlots.voiceCall.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                    isFree: !!slot.isFree
                  }))}]
                : [])),
          // Handle homeVisit slots
          homeVisit: Array.isArray(doctor.availabilitySlots.homeVisit) && doctor.availabilitySlots.homeVisit.length > 0 && doctor.availabilitySlots.homeVisit[0].day
            ? doctor.availabilitySlots.homeVisit.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                startTime: convert12HourTo24Hour(slot.startTime) || "",
                endTime: convert12HourTo24Hour(slot.endTime) || "",
                isFree: !!slot.isFree
              })) : []
            }))
            : (Array.isArray(doctor.availabilitySlots?.homeVisitSelectedDays) && doctor.availabilitySlots.homeVisitSelectedDays.length > 0
              ? doctor.availabilitySlots.homeVisitSelectedDays.map(day => ({
                day,
                slots: Array.isArray(doctor.availabilitySlots.homeVisit) ? doctor.availabilitySlots.homeVisit.map(slot => ({
                  startTime: convert12HourTo24Hour(slot.startTime) || "",
                  endTime: convert12HourTo24Hour(slot.endTime) || "",
                  isFree: !!slot.isFree
                })) : []
              }))
              : (Array.isArray(doctor.availabilitySlots.homeVisit)
                ? [{ day: (Array.isArray(doctor.availabilitySlots.selectedDays) && doctor.availabilitySlots.selectedDays[0]) || "Monday", slots: doctor.availabilitySlots.homeVisit.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                    isFree: !!slot.isFree
                  }))}]
                : [])),
          inPersonSelectedDays: Array.isArray(doctor.availabilitySlots?.inPersonSelectedDays)
            ? doctor.availabilitySlots.inPersonSelectedDays
            : [],
          videoCallSelectedDays: Array.isArray(doctor.availabilitySlots?.videoCallSelectedDays)
            ? doctor.availabilitySlots.videoCallSelectedDays
            : [],
          voiceCallSelectedDays: Array.isArray(doctor.availabilitySlots?.voiceCallSelectedDays)
            ? doctor.availabilitySlots.voiceCallSelectedDays
            : [],
          homeVisitSelectedDays: Array.isArray(doctor.availabilitySlots?.homeVisitSelectedDays)
            ? doctor.availabilitySlots.homeVisitSelectedDays
            : [],
          selectedDays: Array.isArray(doctor.availabilitySlots?.selectedDays)
            ? doctor.availabilitySlots.selectedDays
            : [],
        }
        : (() => {
          // Fallback logic for old availability format
          if (Array.isArray(doctor.availability) && doctor.availability.length > 0) {
            const selectedDays = doctor.availability.map(a => a.day).filter(Boolean);
            
            // Collect all slots by type across all days
            const inPersonSlotsByDay = doctor.availability.map(dayAvail => {
              const ipSlot = dayAvail.slots?.find(s => s.consultationType === "in_person") || (dayAvail.startTime ? { startTime: dayAvail.startTime, endTime: dayAvail.endTime } : null);
              if (ipSlot && ipSlot.startTime) {
                return {
                  day: dayAvail.day,
                  slots: [{
                    startTime: convert12HourTo24Hour(ipSlot.startTime) || "",
                    endTime: convert12HourTo24Hour(ipSlot.endTime) || "",
                    isFree: !!ipSlot.isFree
                  }]
                };
              }
              return null;
            }).filter(Boolean);

            const videoCallSlotsByDay = doctor.availability.map(dayAvail => {
              const vcSlot = dayAvail.slots?.find(s => s.consultationType === "call_video" || s.consultationType === "video_call");
              if (vcSlot && vcSlot.startTime) {
                return {
                  day: dayAvail.day,
                  slots: [{
                    startTime: convert12HourTo24Hour(vcSlot.startTime) || "",
                    endTime: convert12HourTo24Hour(vcSlot.endTime) || "",
                    isFree: !!vcSlot.isFree
                  }]
                };
              }
              return null;
            }).filter(Boolean);

            return {
              inPerson: inPersonSlotsByDay,
              videoCall: videoCallSlotsByDay,
              voiceCall: [],
              selectedDays: selectedDays,
              inPersonSelectedDays: inPersonSlotsByDay.map(d => d.day),
              videoCallSelectedDays: videoCallSlotsByDay.map(d => d.day),
              voiceCallSelectedDays: [],
              homeVisitSelectedDays: [],
            };
          }
          return { inPerson: [], videoCall: [], voiceCall: [], selectedDays: [] };
        })(),
      averageConsultationMinutes: doctor.averageConsultationMinutes || 20,
      documents: Array.isArray(doctor.documents) ? doctor.documents : [],
      digitalSignature: doctor.digitalSignature
        ? {
          imageUrl: normalizeImageUrl(doctor.digitalSignature.imageUrl || ""),
          uploadedAt: doctor.digitalSignature.uploadedAt || null,
        }
        : { imageUrl: "", uploadedAt: null },
      status: doctor.status || "pending",
      isActive: doctor.isActive !== undefined ? doctor.isActive : true,
    };
  };

  // Fetch doctor profile from backend
  useEffect(() => {
    const fetchDoctorProfile = async () => {
      const token = getAuthToken("doctor");
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);

        // Try to load from cache first for faster initial render
        const storage = localStorage.getItem("doctorAuthToken")
          ? localStorage
          : sessionStorage;
        const cachedProfile = JSON.parse(
          storage.getItem("doctorProfile") || "{}",
        );
        if (Object.keys(cachedProfile).length > 0) {
          // Set initial form data from cache
          const cachedData = {
            firstName: cachedProfile.firstName || "",
            lastName: cachedProfile.lastName || "",
            email: cachedProfile.email || "",
            phone: cachedProfile.phone || "",
            gender: cachedProfile.gender || "",
            profileImage: normalizeImageUrl(
              cachedProfile.profileImage ||
              cachedProfile.documents?.profileImage ||
              "",
            ),
            specialization: cachedProfile.specialization || "",
            licenseNumber: cachedProfile.licenseNumber || "",
            experienceYears: cachedProfile.experienceYears || 0,
            qualification: cachedProfile.qualification || "",
            bio: cachedProfile.bio || "",
            fees: cachedProfile.fees
              ? {
                inPerson: {
                  original:
                    cachedProfile.fees.inPerson?.original ||
                    cachedProfile.original_fees ||
                    0,
                  discount:
                    cachedProfile.fees.inPerson?.discount ||
                    cachedProfile.discount_amount ||
                    0,
                  final:
                    cachedProfile.fees.inPerson?.final ||
                    cachedProfile.consultationFee ||
                    0,
                  selectedDays: Array.isArray(
                    cachedProfile.fees.inPerson?.selectedDays,
                  )
                    ? cachedProfile.fees.inPerson.selectedDays
                    : [],
                },
                videoCall: {
                  original: cachedProfile.fees.videoCall?.original || 0,
                  discount: cachedProfile.fees.videoCall?.discount || 0,
                  final: cachedProfile.fees.videoCall?.final || 0,
                  selectedDays: Array.isArray(
                    cachedProfile.fees.videoCall?.selectedDays,
                  )
                    ? cachedProfile.fees.videoCall.selectedDays
                    : [],
                },
                voiceCall: {
                  original: cachedProfile.fees.voiceCall?.original || 0,
                  discount: cachedProfile.fees.voiceCall?.discount || 0,
                  final: cachedProfile.fees.voiceCall?.final || 0,
                  selectedDays: Array.isArray(
                    cachedProfile.fees.voiceCall?.selectedDays,
                  )
                    ? cachedProfile.fees.voiceCall.selectedDays
                    : [],
                },
                homeVisit: {
                  original: cachedProfile.fees.homeVisit?.original || 0,
                  discount: cachedProfile.fees.homeVisit?.discount || 0,
                  final: cachedProfile.fees.homeVisit?.final || 0,
                  selectedDays: Array.isArray(
                    cachedProfile.fees.homeVisit?.selectedDays,
                  )
                    ? cachedProfile.fees.homeVisit.selectedDays
                    : [],
                },
              }
              : {
                inPerson: {
                  original: cachedProfile.original_fees || 0,
                  discount: cachedProfile.discount_amount || 0,
                  final: cachedProfile.consultationFee || 0,
                  selectedDays: [],
                },
                videoCall: {
                  original: 0,
                  discount: 0,
                  final: 0,
                  selectedDays: [],
                },
                voiceCall: {
                  original: 0,
                  discount: 0,
                  final: 0,
                  selectedDays: [],
                },
                homeVisit: {
                  original: 0,
                  discount: 0,
                  final: 0,
                  selectedDays: [],
                },
              },
            original_fees: cachedProfile.original_fees || 0,
            discount_amount: cachedProfile.discount_amount || 0,
            consultationFee: cachedProfile.consultationFee || 0,
            education: Array.isArray(cachedProfile.education)
              ? cachedProfile.education
              : [],
            languages: Array.isArray(cachedProfile.languages)
              ? cachedProfile.languages
              : [],
            services: Array.isArray(cachedProfile.services)
              ? cachedProfile.services.filter(isInPersonService)
              : [],
            consultationModes: Array.isArray(cachedProfile.consultationModes)
              ? cachedProfile.consultationModes.map((mode) => {
                if (mode === "video" || mode === "call") return "video_call";
                if (mode === "audio") return "voice_call";
                return mode;
              })
              : [],
            clinicDetails: cachedProfile.clinicDetails || {
              name: "",
              address: {
                line1: "",
                line2: "",
                city: "",
                state: "",
                postalCode: "",
                country: "",
              },
            },
            availability: Array.isArray(cachedProfile.availability)
              ? cachedProfile.availability
              : [],
            availabilitySlots: cachedProfile.availabilitySlots
              ? {
                // Handle inPerson slots - convert to array if needed
                inPerson: Array.isArray(cachedProfile.availabilitySlots.inPerson)
                  ? cachedProfile.availabilitySlots.inPerson.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                  }))
                  : cachedProfile.availabilitySlots.inPerson?.startTime && cachedProfile.availabilitySlots.inPerson?.endTime
                    ? [{
                      startTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.inPerson.startTime) || "",
                      endTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.inPerson.endTime) || "",
                    }]
                    : [],
                // Handle videoCall slots - convert to array if needed
                videoCall: Array.isArray(cachedProfile.availabilitySlots.videoCall)
                  ? cachedProfile.availabilitySlots.videoCall.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                  }))
                  : cachedProfile.availabilitySlots.videoCall?.startTime && cachedProfile.availabilitySlots.videoCall?.endTime
                    ? [{
                      startTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.videoCall.startTime) || "",
                      endTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.videoCall.endTime) || "",
                    }]
                    : [],
                // Handle voiceCall slots - convert to array if needed
                voiceCall: Array.isArray(cachedProfile.availabilitySlots.voiceCall)
                  ? cachedProfile.availabilitySlots.voiceCall.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                  }))
                  : cachedProfile.availabilitySlots.voiceCall?.startTime && cachedProfile.availabilitySlots.voiceCall?.endTime
                    ? [{
                      startTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.voiceCall.startTime) || "",
                      endTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.voiceCall.endTime) || "",
                    }]
                    : [],
                // Handle homeVisit slots - convert to array if needed
                homeVisit: Array.isArray(cachedProfile.availabilitySlots.homeVisit)
                  ? cachedProfile.availabilitySlots.homeVisit.map(slot => ({
                    startTime: convert12HourTo24Hour(slot.startTime) || "",
                    endTime: convert12HourTo24Hour(slot.endTime) || "",
                  }))
                  : cachedProfile.availabilitySlots.homeVisit?.startTime && cachedProfile.availabilitySlots.homeVisit?.endTime
                    ? [{
                      startTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.homeVisit.startTime) || "",
                      endTime: convert12HourTo24Hour(cachedProfile.availabilitySlots.homeVisit.endTime) || "",
                    }]
                    : [],
                // Keep callVideo for backward compatibility
                callVideo: {
                  startTime:
                    convert12HourTo24Hour(
                      cachedProfile.availabilitySlots.callVideo?.startTime,
                    ) || "",
                  endTime:
                    convert12HourTo24Hour(
                      cachedProfile.availabilitySlots.callVideo?.endTime,
                    ) || "",
                },
                selectedDays: Array.isArray(
                  cachedProfile.availabilitySlots.selectedDays,
                )
                  ? cachedProfile.availabilitySlots.selectedDays
                  : [],
              }
              : {
                inPerson: [],
                videoCall: [],
                voiceCall: [],
                callVideo: { startTime: "", endTime: "" },
                selectedDays: [],
              },
            averageConsultationMinutes:
              cachedProfile.averageConsultationMinutes || 20,
            documents: Array.isArray(cachedProfile.documents)
              ? cachedProfile.documents
              : [],
            digitalSignature: cachedProfile.digitalSignature
              ? {
                imageUrl: normalizeImageUrl(
                  cachedProfile.digitalSignature.imageUrl || "",
                ),
                uploadedAt: cachedProfile.digitalSignature.uploadedAt || null,
              }
              : {
                imageUrl: "",
                uploadedAt: null,
              },
            status: cachedProfile.status || "pending",
            isActive:
              cachedProfile.isActive !== undefined
                ? cachedProfile.isActive
                : true,
          };
          setFormData(cachedData);
          // Store stable value
          setStableAverageConsultationMinutes(
            cachedProfile.averageConsultationMinutes || 20,
          );
        }

        // Then fetch fresh data from backend
        const response = await getDoctorProfile();
        if (response) {
          const doctor = response.doctor || response;
          setReferralInfo({
            code: doctor.referralCode || "",
            count: doctor.referralCount || 0,
          });

          // Transform backend data to frontend format
          const transformedData = {
            firstName: doctor.firstName || "",
            lastName: doctor.lastName || "",
            email: doctor.email || "",
            phone: doctor.phone || "",
            gender: doctor.gender || "",
            profileImage: normalizeImageUrl(
              doctor.profileImage || doctor.documents?.profileImage || "",
            ),
            specialization: doctor.specialization || "",
            licenseNumber: doctor.licenseNumber || "",
            experienceYears: doctor.experienceYears || 0,
            qualification: doctor.qualification || "",
            bio: doctor.bio || "",
            fees: doctor.fees
              ? {
                inPerson: {
                  original:
                    doctor.fees.inPerson?.original ||
                    doctor.original_fees ||
                    0,
                  discount:
                    doctor.fees.inPerson?.discount ||
                    doctor.discount_amount ||
                    0,
                  final:
                    doctor.fees.inPerson?.final ||
                    doctor.consultationFee ||
                    0,
                  codEnabled: !!doctor.fees.inPerson?.codEnabled,
                  confirmSlotPercentage:
                    doctor.fees.inPerson?.confirmSlotPercentage || 0,
                  confirmSlotAmount:
                    doctor.fees.inPerson?.confirmSlotAmount || 0,
                  selectedDays: Array.isArray(
                    doctor.fees.inPerson?.selectedDays,
                  )
                    ? doctor.fees.inPerson.selectedDays
                    : [],
                },
                videoCall: {
                  original: doctor.fees.videoCall?.original || 0,
                  discount: doctor.fees.videoCall?.discount || 0,
                  final: doctor.fees.videoCall?.final || 0,
                  selectedDays: Array.isArray(
                    doctor.fees.videoCall?.selectedDays,
                  )
                    ? doctor.fees.videoCall.selectedDays
                    : [],
                },
                voiceCall: {
                  original: doctor.fees.voiceCall?.original || 0,
                  discount: doctor.fees.voiceCall?.discount || 0,
                  final: doctor.fees.voiceCall?.final || 0,
                  selectedDays: Array.isArray(
                    doctor.fees.voiceCall?.selectedDays,
                  )
                    ? doctor.fees.voiceCall.selectedDays
                    : [],
                },
                homeVisit: {
                  original: doctor.fees.homeVisit?.original || 0,
                  discount: doctor.fees.homeVisit?.discount || 0,
                  final: doctor.fees.homeVisit?.final || 0,
                  selectedDays: Array.isArray(
                    doctor.fees.homeVisit?.selectedDays,
                  )
                    ? doctor.fees.homeVisit.selectedDays
                    : [],
                },
              }
              : {
                inPerson: {
                  original: doctor.original_fees || 0,
                  discount: doctor.discount_amount || 0,
                  final: doctor.consultationFee || 0,
                  codEnabled: false,
                  confirmSlotPercentage: 0,
                  confirmSlotAmount: 0,
                  selectedDays: [],
                },
                videoCall: {
                  original: 0,
                  discount: 0,
                  final: 0,
                  selectedDays: [],
                },
                voiceCall: {
                  original: 0,
                  discount: 0,
                  final: 0,
                  selectedDays: [],
                },
                homeVisit: {
                  original: 0,
                  discount: 0,
                  final: 0,
                  selectedDays: [],
                },
              },
            original_fees: doctor.original_fees || 0,
            discount_amount: doctor.discount_amount || 0,
            consultationFee: doctor.consultationFee || 0,
            education: Array.isArray(doctor.education) ? doctor.education : [],
            languages: Array.isArray(doctor.languages) ? doctor.languages : [],
            services: Array.isArray(doctor.services) ? doctor.services.filter(isInPersonService) : [],
            consultationModes: Array.isArray(doctor.consultationModes)
              ? doctor.consultationModes.map((mode) => {
                if (mode === "video" || mode === "call") return "video_call";
                if (mode === "audio") return "voice_call";
                return mode;
              })
              : [],
            clinicDetails: doctor.clinicDetails || {
              name: "",
              address: {
                line1: "",
                line2: "",
                city: "",
                state: "",
                postalCode: "",
                country: "",
              },
            },
            availability: Array.isArray(doctor.availability)
              ? doctor.availability
              : [],
            availabilitySlots: doctor.availabilitySlots
              ? {
                // Handle inPerson slots - convert to array if needed
                inPerson: Array.isArray(doctor.availabilitySlots.inPerson) && doctor.availabilitySlots.inPerson.length > 0 && doctor.availabilitySlots.inPerson[0].day
                  ? doctor.availabilitySlots.inPerson.map(dayConfig => ({
                    day: dayConfig.day,
                    slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    })) : []
                  }))
                  : (Array.isArray(doctor.availabilitySlots?.inPersonSelectedDays) ? doctor.availabilitySlots.inPersonSelectedDays.map(day => ({
                    day,
                    slots: Array.isArray(doctor.availabilitySlots.inPerson) ? doctor.availabilitySlots.inPerson.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    })) : []
                  })) : []),
                videoCall: Array.isArray(doctor.availabilitySlots.videoCall) && doctor.availabilitySlots.videoCall.length > 0 && doctor.availabilitySlots.videoCall[0].day
                  ? doctor.availabilitySlots.videoCall.map(dayConfig => ({
                    day: dayConfig.day,
                    slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    })) : []
                  }))
                  : (Array.isArray(doctor.availabilitySlots?.videoCallSelectedDays) ? doctor.availabilitySlots.videoCallSelectedDays.map(day => ({
                    day,
                    slots: Array.isArray(doctor.availabilitySlots.videoCall) ? doctor.availabilitySlots.videoCall.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    })) : []
                  })) : []),
                voiceCall: Array.isArray(doctor.availabilitySlots.voiceCall) && doctor.availabilitySlots.voiceCall.length > 0 && doctor.availabilitySlots.voiceCall[0].day
                  ? doctor.availabilitySlots.voiceCall.map(dayConfig => ({
                    day: dayConfig.day,
                    slots: Array.isArray(dayConfig.slots) ? dayConfig.slots.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    })) : []
                  }))
                  : (Array.isArray(doctor.availabilitySlots?.voiceCallSelectedDays) ? doctor.availabilitySlots.voiceCallSelectedDays.map(day => ({
                    day,
                    slots: Array.isArray(doctor.availabilitySlots.voiceCall) ? doctor.availabilitySlots.voiceCall.map(slot => ({
                      startTime: convert12HourTo24Hour(slot.startTime) || "",
                      endTime: convert12HourTo24Hour(slot.endTime) || "",
                      isFree: !!slot.isFree
                    })) : []
                  })) : []),
                inPersonSelectedDays: Array.isArray(doctor.availabilitySlots?.inPersonSelectedDays)
                  ? doctor.availabilitySlots.inPersonSelectedDays
                  : [],
                videoCallSelectedDays: Array.isArray(doctor.availabilitySlots?.videoCallSelectedDays)
                  ? doctor.availabilitySlots.videoCallSelectedDays
                  : [],
                voiceCallSelectedDays: Array.isArray(doctor.availabilitySlots?.voiceCallSelectedDays)
                  ? doctor.availabilitySlots.voiceCallSelectedDays
                  : [],
                selectedDays: Array.isArray(
                  doctor.availabilitySlots.selectedDays,
                )
                  ? doctor.availabilitySlots.selectedDays
                  : [],
              }
              : (() => {
                // Convert old availability format to new format
                if (
                  Array.isArray(doctor.availability) &&
                  doctor.availability.length > 0
                ) {
                  const firstAvail = doctor.availability[0];
                  const inPersonSlot =
                    firstAvail.slots?.find(
                      (s) => s.consultationType === "in_person",
                    ) ||
                    (firstAvail.startTime
                      ? {
                        startTime: firstAvail.startTime,
                        endTime: firstAvail.endTime,
                      }
                      : null);
                  const callVideoSlot = firstAvail.slots?.find(
                    (s) => s.consultationType === "call_video",
                  );
                  const selectedDays = doctor.availability
                    .map((a) => a.day)
                    .filter(Boolean);

                  return {
                    inPerson: inPersonSlot ? [{
                      startTime:
                        convert12HourTo24Hour(inPersonSlot?.startTime) || "",
                      endTime:
                        convert12HourTo24Hour(inPersonSlot?.endTime) || "",
                    }] : [],
                    videoCall: [],
                    voiceCall: [],
                    callVideo: {
                      startTime:
                        convert12HourTo24Hour(callVideoSlot?.startTime) || "",
                      endTime:
                        convert12HourTo24Hour(callVideoSlot?.endTime) || "",
                    },
                    selectedDays: selectedDays,
                  };
                }
                return {
                  inPerson: [],
                  videoCall: [],
                  voiceCall: [],
                  callVideo: { startTime: "", endTime: "" },
                  selectedDays: [],
                };
              })(),
            averageConsultationMinutes: doctor.averageConsultationMinutes || 20,
            documents:
              doctor.documents && Array.isArray(doctor.documents)
                ? doctor.documents
                : [],
            digitalSignature: doctor.digitalSignature
              ? {
                imageUrl: normalizeImageUrl(
                  doctor.digitalSignature.imageUrl || "",
                ),
                uploadedAt: doctor.digitalSignature.uploadedAt || null,
              }
              : {
                imageUrl: "",
                uploadedAt: null,
              },
            status: doctor.status || "pending",
            isActive: doctor.isActive !== undefined ? doctor.isActive : true,
          };

          setFormData(transformedData);
          // Store stable value from backend
          setStableAverageConsultationMinutes(
            doctor.averageConsultationMinutes || 20,
          );

          // Update cache
          const storage = localStorage.getItem("doctorAuthToken")
            ? localStorage
            : sessionStorage;
          storage.setItem("doctorProfile", JSON.stringify(doctor));
        }
      } catch (error) {
        console.error("Error fetching doctor profile:", error);
        toast.error("Failed to load profile data. Please refresh the page.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDoctorProfile();
  }, []);

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const servicesRes = await getServices();
        if (Array.isArray(servicesRes)) {
          setAvailableServices(servicesRes.map((service) => service.name).filter((name) => name && isInPersonService(name)));
        }
      } catch (error) {
        console.error("Error fetching services:", error);
      }
    };

    fetchServices();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (servicesDropdownRef.current && !servicesDropdownRef.current.contains(event.target)) {
        setShowServicesDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredServices = availableServices.filter((service) => {
    const term = serviceSearchTerm.toLowerCase().trim();
    const matchesSearch = !term || service.toLowerCase().includes(term);
    const alreadySelected = (formData.services || []).includes(service);
    return matchesSearch && !alreadySelected;
  });

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(date);
  };

  const formatAddress = (address) => {
    if (!address) return "—";
    const parts = [
      address.line1,
      address.line2,
      [address.city, address.state].filter(Boolean).join(", "),
      address.postalCode,
      address.country,
    ].filter(Boolean);
    return parts.join(", ") || "—";
  };

  const handleInputChange = (field, value) => {
    if (field === "experienceYears" && value < 0) {
      value = 0;
    }
    if (field.includes(".")) {
      const parts = field.split(".");

      // Handle fee calculations for fees.inPerson.original, fees.inPerson.discount, etc.
      if (
        parts.length === 3 &&
        parts[0] === "fees" &&
        (parts[2] === "original" ||
          parts[2] === "discount" ||
          parts[2] === "confirmSlotPercentage")
      ) {
        const [, mode, subField] = parts;
        setFormData((prev) => {
          const currentFees = prev.fees || {};
          const currentModeFees = currentFees[mode] || {
            original: 0,
            discount: 0,
            final: 0,
            confirmSlotPercentage: 0,
            confirmSlotAmount: 0,
            selectedDays: [],
          };

          const originalValue =
            subField === "original" ? value : currentModeFees.original;
          const discountValue =
            subField === "discount" ? value : currentModeFees.discount;
          const percentageValue =
            subField === "confirmSlotPercentage"
              ? value
              : currentModeFees.confirmSlotPercentage;

          const original = parseFloat(originalValue) || 0;
          const discount = parseFloat(discountValue) || 0;
          const final = Math.max(0, original - discount);
          const percentage = parseFloat(percentageValue) || 0;
          const confirmSlotAmount = Math.round((final * percentage) / 100);

          const updatedFees = {
            ...currentFees,
            [mode]: {
              ...currentModeFees,
              [subField]: value,
              final: final,
              confirmSlotAmount: confirmSlotAmount,
            },
          };

          // Sync with top-level fields for inPerson
          const updatedData = {
            ...prev,
            fees: updatedFees,
          };

          if (mode === "inPerson") {
            updatedData.original_fees = original;
            updatedData.discount_amount = discount;
            updatedData.consultationFee = final;
          }

          return updatedData;
        });
        return;
      }

      if (parts.length === 2) {
        const [parent, child] = parts;
        setFormData((prev) => ({
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: value,
          },
        }));
      } else if (parts.length === 3) {
        const [parent, child, grandchild] = parts;
        setFormData((prev) => ({
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: {
              ...prev[parent]?.[child],
              [grandchild]: value,
            },
          },
        }));
      } else if (parts.length === 4) {
        // Handle fees.inPerson.selectedDays or similar
        const [parent, child, grandchild, greatGrandchild] = parts;
        setFormData((prev) => ({
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: {
              ...prev[parent]?.[child],
              [grandchild]: {
                ...prev[parent]?.[child]?.[grandchild],
                [greatGrandchild]: value,
              },
            },
          },
        }));
      }
    } else {
      setFormData((prev) => {
        const nextData = { ...prev, [field]: value };

        // Handle auto-calculation for nested fee fields
        if (field.startsWith("fees.")) {
          const parts = field.split(".");
          if (parts.length === 3) {
            const [, mode, subField] = parts;
            const original =
              parseFloat(
                subField === "original" ? value : prev.fees[mode].original,
              ) || 0;
            const discount =
              parseFloat(
                subField === "discount" ? value : prev.fees[mode].discount,
              ) || 0;
            const final = Math.max(0, original - discount);

            nextData.fees = {
              ...nextData.fees,
              [mode]: {
                ...nextData.fees[mode],
                [subField]: value,
                final: final,
              },
            };

            // Sync with top-level fields for inPerson
            if (mode === "inPerson") {
              nextData.original_fees = original;
              nextData.discount_amount = discount;
              nextData.consultationFee = final;
            }
          }
        }

        // Handle auto-calculation for top-level fee fields (backward compatibility)
        if (field === "original_fees" || field === "discount_amount") {
          const original =
            parseFloat(
              field === "original_fees" ? value : prev.original_fees,
            ) || 0;
          const discount =
            parseFloat(
              field === "discount_amount" ? value : prev.discount_amount,
            ) || 0;
          const final = Math.max(0, original - discount);
          nextData.consultationFee = final;

          // Sync with nested fees.inPerson
          nextData.fees = {
            ...nextData.fees,
            inPerson: {
              ...nextData.fees.inPerson,
              original: original,
              discount: discount,
              final: final,
            },
          };
        }

        return nextData;
      });
    }
  };

  const handleArrayAdd = (field, newItem) => {
    if (!newItem || (typeof newItem === "string" && !newItem.trim())) {
      return;
    }
    setFormData((prev) => {
      const currentArray = prev[field] || [];
      // For tag-like string arrays, check if value already exists (case-insensitive)
      if ((field === "languages" || field === "services") && typeof newItem === "string") {
        const exists = currentArray.some(
          (item) =>
            typeof item === "string" &&
            item.toLowerCase().trim() === newItem.toLowerCase().trim(),
        );
        if (exists) {
          return prev; // Don't add duplicate
        }
      }
      return {
        ...prev,
        [field]: [...currentArray, newItem],
      };
    });
  };

  const handleArrayRemove = (field, index) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  };

  const handleArrayItemChange = (field, index, subField, value) => {
    setFormData((prev) => {
      const updated = [...(prev[field] || [])];
      let finalValue = value;
      if (field === "education" && subField === "year") {
        finalValue = String(value || "").replace(/\D/g, "").slice(0, 4);
      }
      updated[index] = { ...updated[index], [subField]: finalValue };
      return { ...prev, [field]: updated };
    });
  };

  // Save an uploaded file to the profile immediately, so it is not lost
  const persistUpload = async (changes) => {
    await updateDoctorProfile(changes);
    setSavedVersion((version) => version + 1);
  };

  const handleProfileImageChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Check if file is an image
    if (!file.type.startsWith("image/")) {
      toast.warning("Please select an image file");
      return;
    }

    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.warning("Image size should be less than 5MB");
      return;
    }

    try {
      toast.info("Uploading image...");
      const response = await uploadProfileImage(file);

      if (response && response.url) {
        const imageUrl = normalizeImageUrl(response.url);
        await persistUpload({ profileImage: imageUrl });
        setFormData((prev) => ({
          ...prev,
          profileImage: imageUrl,
        }));
        toast.success("Profile image uploaded successfully!");
      }
    } catch (error) {
      console.error("Error uploading profile image:", error);
      toast.error(error.message || "Failed to upload profile image");
    }
  };

  const handleClinicImagesChange = async (event) => {
    const files = Array.from(event.target.files);
    if (!files || files.length === 0) return;

    // Check current images count
    const currentImages = formData.clinicDetails?.images || [];
    const totalImages = currentImages.length + files.length;

    if (totalImages > 5) {
      toast.warning(`You can upload maximum 5 images. You have ${currentImages.length} images already.`);
      return;
    }

    // Validate each file
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        toast.warning("Please select only image files");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.warning("Each image size should be less than 5MB");
        return;
      }
    }

    try {
      toast.info(`Uploading ${files.length} image(s)...`);

      // Upload all images
      const uploadPromises = files.map(file => uploadProfileImage(file));
      const responses = await Promise.all(uploadPromises);

      // Filter successful uploads and normalize URLs
      const newImages = responses
        .filter(response => response && response.url)
        .map(response => ({
          url: response.url,
          publicId: response.publicId || '',
          uploadedAt: new Date()
        }));

      if (newImages.length > 0) {
        await persistUpload({ clinicDetails: { images: [...currentImages, ...newImages] } });
        setFormData((prev) => ({
          ...prev,
          clinicDetails: {
            ...prev.clinicDetails,
            images: [...(prev.clinicDetails?.images || []), ...newImages]
          }
        }));
        toast.success(`${newImages.length} image(s) uploaded successfully!`);
      }
    } catch (error) {
      console.error("Error uploading clinic images:", error);
      toast.error(error.message || "Failed to upload clinic images");
    }

    // Reset file input
    event.target.value = "";
  };


  const handleSignatureUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Check if file is an image
    if (!file.type.startsWith("image/")) {
      toast.warning("Please select an image file");
      return;
    }

    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.warning("Image size should be less than 5MB");
      return;
    }

    try {
      // Upload the image directly
      toast.info("Uploading signature...");
      const response = await uploadSignature(file);

      if (response && response.url) {
        const imageUrl = normalizeImageUrl(response.url);
        await persistUpload({ digitalSignature: { imageUrl, uploadedAt: new Date() } });
        setFormData((prev) => ({
          ...prev,
          digitalSignature: {
            imageUrl: imageUrl,
            uploadedAt: new Date(),
          },
        }));
        toast.success("Signature uploaded successfully!");
      }
    } catch (error) {
      console.error("Error uploading signature:", error);
      toast.error(error.message || "Failed to upload signature");
    }

    // Reset file input
    event.target.value = "";
  };

  const handleDocumentUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    // Validate files
    const maxSize = 5 * 1024 * 1024; // 5MB
    const maxFiles = 10;
    
    const currentDocsCount = formData.documents?.length || 0;
    if (currentDocsCount + files.length > maxFiles) {
      toast.error(`Maximum ${maxFiles} documents allowed. Please remove some documents first.`);
      return;
    }

    for (const file of files) {
      if (!isDocumentFile(file)) {
        toast.error(`${file.name} is not supported. Upload a PDF, JPG, PNG or WEBP file.`);
        return;
      }
      // large images are compressed below, so the limit only applies to PDFs
      if (file.type === "application/pdf" && file.size > maxSize) {
        toast.error(`${file.name} is too large. Maximum file size is 5MB.`);
        return;
      }
    }

    try {
      toast.info("Uploading document...");
      const convertFileToBase64 = (file) => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => resolve({
            name: file.name,
            data: reader.result,
            type: file.type
          });
          reader.onerror = reject;
        });
      };

      const base64Files = await Promise.all(
        files.map(async (file) => convertFileToBase64(await shrinkImage(file, 1024 * 1024))),
      );
      
      const response = await updateDoctorProfile({ 
        documents: [...(formData.documents || []), ...base64Files] 
      });
      
      if (response) {
         const savedDoctor = response.data || response.doctor || response;
         setFormData((prev) => ({
           ...prev,
           documents: savedDoctor.documents || []
         }));
         setSavedVersion((version) => version + 1);
         toast.success("Document uploaded successfully!");
      }

    } catch (error) {
      console.error("Error uploading document:", error);
      toast.error(error.message || "Failed to upload document");
    }
    event.target.value = "";
  };

  const handleRemoveSignature = () => {
    setFormData((prev) => ({
      ...prev,
      digitalSignature: {
        imageUrl: "",
        uploadedAt: null,
      },
    }));
  };

  // Helper function to convert 24-hour format to 12-hour format for storage
  const convertTo12HourForStorage = (time24) => {
    if (!time24) return "";

    // Handle both "HH:MM" and "HH:MM:SS" formats
    const [hours, minutes] = time24.split(":").map(Number);
    if (isNaN(hours) || isNaN(minutes)) return time24;

    const period = hours >= 12 ? "PM" : "AM";
    const hours12 = hours % 12 || 12; // Convert 0 to 12 for 12 AM
    const minutesStr = minutes.toString().padStart(2, "0");

    return `${hours12}:${minutesStr} ${period}`;
  };

  const handleSave = async () => {
    const token = getAuthToken("doctor");
    if (!token) {
      toast.error("Please login to save profile");
      return;
    }

    // Helper to convert time string to minutes for comparison
    const timeToMinutes = (timeStr) => {
        if (!timeStr) return 0;
        
        let hours, minutes;
        if (timeStr.includes('AM') || timeStr.includes('PM')) {
            // Handle 12-hour format
            const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
            if (!match) return 0;
            hours = parseInt(match[1], 10);
            minutes = parseInt(match[2], 10);
            const period = match[3].toUpperCase();
            if (period === 'PM' && hours !== 12) hours += 12;
            if (period === 'AM' && hours === 12) hours = 0;
        } else {
            // Handle 24-hour format
            const parts = timeStr.split(':');
            hours = parseInt(parts[0], 10);
            minutes = parseInt(parts[1], 10);
        }
        return hours * 60 + minutes;
    };

    // Keep only filled slots on checked days
    const chosenDays = formData.availabilitySlots?.inPersonSelectedDays || [];
    const clinicSlots = [];
    for (const { day, slots = [] } of formData.availabilitySlots?.inPerson || []) {
      if (!chosenDays.includes(day)) continue;
      const filled = slots.filter((slot) => slot.startTime || slot.endTime);
      const ranges = [];
      for (const slot of filled) {
        if (!slot.startTime || !slot.endTime) {
          toast.error(`Enter both start and end time on ${day}.`);
          return;
        }
        const start = timeToMinutes(slot.startTime);
        const end = timeToMinutes(slot.endTime);
        if (start >= end) {
          toast.error(`End time must be after start time on ${day}.`);
          return;
        }
        if (slot.period && slot.period !== getSlotPeriod({ startTime: slot.startTime })) {
          toast.error(`${day}: morning timings must start before 12 PM and afternoon timings from 12 PM.`);
          return;
        }
        if (ranges.some((other) => start < other.end && other.start < end)) {
          toast.error(`Timings overlap on ${day}.`);
          return;
        }
        ranges.push({ start, end });
      }
      if (filled.length) clinicSlots.push({ day, slots: filled });
    }

    const postalCode = String(formData.clinicDetails?.address?.postalCode || "").trim();
    if (postalCode && !/^\d{6}$/.test(postalCode)) {
      toast.error("Postal code must be a 6-digit number.");
      return;
    }

    try {
      setIsSaving(true);

      // Prepare availabilitySlots for backend (convert to 12-hour format)
      const availabilitySlotsForBackend = formData.availabilitySlots
        ? {
          inPerson: clinicSlots.map(dayConfig => ({
              day: dayConfig.day,
              slots: dayConfig.slots.map(slot => ({
                startTime: convertTo12HourForStorage(slot.startTime),
                endTime: convertTo12HourForStorage(slot.endTime),
                isFree: !!slot.isFree,
              })),
            })),
          videoCall: Array.isArray(formData.availabilitySlots.videoCall)
            ? formData.availabilitySlots.videoCall.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots) 
                ? dayConfig.slots.map(slot => ({
                    startTime: convertTo12HourForStorage(slot.startTime),
                    endTime: convertTo12HourForStorage(slot.endTime),
                    isFree: !!slot.isFree,
                  }))
                : []
            }))
            : [],
          voiceCall: Array.isArray(formData.availabilitySlots.voiceCall)
            ? formData.availabilitySlots.voiceCall.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots) 
                ? dayConfig.slots.map(slot => ({
                    startTime: convertTo12HourForStorage(slot.startTime),
                    endTime: convertTo12HourForStorage(slot.endTime),
                    isFree: !!slot.isFree,
                  }))
                : []
            }))
            : [],
          homeVisit: Array.isArray(formData.availabilitySlots.homeVisit)
            ? formData.availabilitySlots.homeVisit.map(dayConfig => ({
              day: dayConfig.day,
              slots: Array.isArray(dayConfig.slots)
                ? dayConfig.slots.map(slot => ({
                    startTime: convertTo12HourForStorage(slot.startTime),
                    endTime: convertTo12HourForStorage(slot.endTime),
                    isFree: !!slot.isFree,
                  }))
                : []
            }))
            : [],
          // Mode-specific selected days
          inPersonSelectedDays: Array.isArray(formData.availabilitySlots.inPersonSelectedDays)
            ? formData.availabilitySlots.inPersonSelectedDays
            : [],
          videoCallSelectedDays: Array.isArray(formData.availabilitySlots.videoCallSelectedDays)
            ? formData.availabilitySlots.videoCallSelectedDays
            : [],
          voiceCallSelectedDays: Array.isArray(formData.availabilitySlots.voiceCallSelectedDays)
            ? formData.availabilitySlots.voiceCallSelectedDays
            : [],
          homeVisitSelectedDays: Array.isArray(formData.availabilitySlots.homeVisitSelectedDays)
            ? formData.availabilitySlots.homeVisitSelectedDays
            : [],
          // Global selectedDays for backward compatibility
          selectedDays: Array.isArray(formData.availabilitySlots.selectedDays)
            ? formData.availabilitySlots.selectedDays
            : [],
        }
        : null;

      // Generate flat availability array for backward compatibility
      // This maps each day to its specific slots across all modes
      const allDays = [
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
      ];
      
      const availabilityForBackend = [];

      allDays.forEach(day => {
        const slotsForDay = [];
        
        // Find In-Person slots for this day
        const ipDay = availabilitySlotsForBackend?.inPerson?.find(d => d.day === day);
        if (ipDay && Array.isArray(ipDay.slots)) {
          ipDay.slots.forEach(s => slotsForDay.push({
            consultationType: "in_person",
            startTime: s.startTime,
            endTime: s.endTime,
            isFree: !!s.isFree
          }));
        }

        if (slotsForDay.length > 0) {
          availabilityForBackend.push({
            day: day,
            slots: slotsForDay,
            startTime: slotsForDay[0].startTime,
            endTime: slotsForDay[0].endTime
          });
        }
      });

      // Prepare data for backend (match backend expected format)
      const updateData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        gender: formData.gender,
        profileImage: formData.profileImage,
        specialization: formData.specialization,
        licenseNumber: formData.licenseNumber,
        experienceYears: formData.experienceYears,
        qualification: formData.qualification,
        bio: formData.bio,
        fees: formData.fees,
        original_fees: formData.original_fees,
        discount_amount: formData.discount_amount,
        consultationFee: formData.consultationFee,
        education: formData.education,
        languages: formData.languages,
        services: formData.services,
        consultationModes: ["in_person"],
        clinicDetails: formData.clinicDetails,
        availabilitySlots: availabilitySlotsForBackend,
        availability: availabilityForBackend, // For backward compatibility
        averageConsultationMinutes: formData.averageConsultationMinutes,
        documents: formData.documents,
        digitalSignature: formData.digitalSignature,
        isActive: formData.isActive,
      };

      const response = await updateDoctorProfile(updateData);

      if (response) {
        // Update cache
        const storage = localStorage.getItem("doctorAuthToken")
          ? localStorage
          : sessionStorage;
        const savedDoctor = response.doctor || response;
        storage.setItem("doctorProfile", JSON.stringify(savedDoctor));
        storage.setItem(
          "doctorProfileActive",
          JSON.stringify(formData.isActive),
        );

        // Normalize and set form data from response
        const normalizedData = normalizeDoctorData(savedDoctor);
        setFormData(normalizedData);

        // Update stable value with saved value
        if (savedDoctor?.averageConsultationMinutes !== undefined) {
          setStableAverageConsultationMinutes(
            savedDoctor.averageConsultationMinutes,
          );
        } else if (formData.averageConsultationMinutes !== undefined) {
          setStableAverageConsultationMinutes(
            formData.averageConsultationMinutes,
          );
        }

        setSavedVersion((version) => version + 1);
        toast.success("Profile updated successfully!");
        setIsEditing(false);
        if (!isDesktop) setActiveSection(null);
        setShowServicesDropdown(false);
        setServiceSearchTerm("");
      } else {
        toast.error(response.message || "Failed to update profile");
      }
    } catch (error) {
      console.error("Error saving profile:", error);
      toast.error(
        error.message || "Failed to update profile. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async () => {
    const newActiveStatus = !formData.isActive;
    const updatedFormData = { ...formData, isActive: newActiveStatus };
    setFormData(updatedFormData);

    try {
      // Update backend immediately
      const response = await updateDoctorProfile({ isActive: newActiveStatus });

      if (response) {
        // Update cache
        const storage = localStorage.getItem("doctorAuthToken")
          ? localStorage
          : sessionStorage;
        storage.setItem(
          "doctorProfile",
          JSON.stringify(response.doctor || response || updatedFormData),
        );
        storage.setItem("doctorProfileActive", JSON.stringify(newActiveStatus));

        if (newActiveStatus) {
          toast.success("Your profile is now active and visible to doctors.");
        } else {
          toast.info(
            "Your profile is now inactive and will not be visible to doctors.",
          );
        }
      } else {
        // Revert on error
        setFormData(formData);
        toast.error(response.message || "Failed to update profile status");
      }
    } catch (error) {
      // Revert on error
      setFormData(formData);
      console.error("Error updating profile status:", error);
      toast.error(
        error.message || "Failed to update profile status. Please try again.",
      );
    }
  };

  const handleCancel = async () => {
    // Reload original data from backend
    try {
      const response = await getDoctorProfile();
      if (response) {
        const doctor = response.doctor || response;
        setFormData(normalizeDoctorData(doctor));
        // Update stable value when profile is reloaded
        setStableAverageConsultationMinutes(
          doctor.averageConsultationMinutes || 20,
        );
      }
    } catch (error) {
      console.error("Error reloading profile:", error);
      toast.error("Failed to reload profile data");
    }
    setIsEditing(false);
    if (!isDesktop) setActiveSection(null);
    setShowServicesDropdown(false);
    setServiceSearchTerm("");
  };

  const handleSignOut = async () => {
    if (!(await confirmDialog({ title: "Sign out", message: "Do you want to log out?", confirmText: "Yes, log out", danger: true }))) return;
    try {
      const { logoutDoctor } = await import("../doctor-services/doctorService");
      await logoutDoctor();
      toast.success("Logged out successfully");
    } catch (error) {
      console.error("Error during logout:", error);
      // Clear tokens manually if API call fails
      const { clearDoctorTokens } = await import("../doctor-services/doctorService");
      clearDoctorTokens();
      toast.success("Logged out successfully");
    }
    // Force navigation to login page - full page reload to clear all state
    setTimeout(() => {
      window.location.href = "/doctor/login";
    }, 500);
  };

  const currentSection =
    PROFILE_SECTIONS.find((item) => item.id === activeSection) ||
    PROFILE_SECTIONS[0];
  const CurrentSectionIcon = currentSection.icon;
  const isCentreProfile =
    isCentreType(formData.providerType) ||
    isCentreSpecialization(formData.specialization);
  const centreName = (formData.clinicDetails?.name || "").trim();
  const doctorPersonName = `${formData.firstName || ""} ${formData.lastName || ""}`.trim();
  const fullName = (isCentreProfile && centreName) ? centreName : (doctorPersonName || "Doctor");
  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=ffffff&color=11496c&size=128&bold=true`;

  // Show loading state
  if (isLoading) {
    return (
      <>
        <section
          className={`flex flex-col gap-4 pb-24 lg:pb-8`}
        >
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent"></div>
              <p className="mt-4 text-sm text-slate-600">Loading profile...</p>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <section
        className={`flex flex-col gap-4 pb-24 lg:pb-8`}
      >
        {/* Desktop Layout: Sidebar + Content */}
        <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:w-full lg:max-w-6xl lg:mx-auto lg:px-4">
          {/* Left Column - Profile Header (Mobile) / Sidebar (Desktop) */}
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:rounded-2xl">
            <aside className="hidden lg:block overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-lg shadow-slate-200/60">
              {/* Profile Summary */}
              <div className="relative bg-gradient-to-br from-[#1B9A2F] via-[var(--color-primary-dark)] to-[#1B9A2F] px-4 py-5">
                <div
                  className="absolute inset-0 opacity-10"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle, rgba(255,255,255,0.3) 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                  }}
                />
                <div className="relative flex flex-col items-center text-center">
                  <div className="relative h-20 w-20">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfileImageChange}
                      className="hidden"
                      id="doctor-profile-image-input"
                    />
                    <img
                      src={formData.profileImage || avatarFallback}
                      alt={fullName}
                      className="h-full w-full rounded-full object-cover ring-4 ring-white/40 shadow-xl bg-slate-100"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = avatarFallback;
                      }}
                    />
                    {isEditing && (
                      <label
                        htmlFor="doctor-profile-image-input"
                        className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-white text-primary shadow-lg transition hover:scale-110 cursor-pointer"
                      >
                        <IoCameraOutline className="h-4 w-4" />
                      </label>
                    )}
                  </div>
                  <h1 className="mt-3 text-lg font-bold text-white break-words max-w-full">
                    {fullName}
                  </h1>
                  <p className="text-xs text-white/85 truncate max-w-full">
                    {formData.email}
                  </p>
                  {formData.specialization && (
                    <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-3 py-1 text-xs font-semibold text-white">
                      <IoMedicalOutline className="h-3.5 w-3.5" />
                      {formData.specialization}
                    </span>
                  )}
                </div>
              </div>

              {/* Visibility Toggle */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {formData.isActive ? "Active" : "Inactive"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formData.isActive ? "Visible to Doctors" : "Hidden from Doctors"}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={formData.isActive}
                  aria-label="Profile visibility"
                  onClick={handleToggleActive}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${formData.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${formData.isActive ? "translate-x-5" : "translate-x-0.5"}`}
                  />
                </button>
              </div>

              {/* Section Menu */}
              <nav className="space-y-1 p-2">
                {PROFILE_SECTIONS.map(({ id, label, icon: Icon }) => {
                  const isCurrent = activeSection === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveSection(id)}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${isCurrent
                        ? "bg-primary text-white shadow-md"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
                <div className="border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
                  >
                    <IoLogOutOutline className="h-4 w-4 shrink-0" />
                    Sign Out
                  </button>
                </div>
              </nav>
            </aside>

            {/* Profile Header - Mobile (Unchanged) */}
            <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#1B9A2F] via-[var(--color-primary-dark)] to-[#1B9A2F] p-6 sm:p-8 shadow-lg lg:hidden">
              {/* Background Pattern */}
              <div
                className="absolute inset-0 opacity-10"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(255,255,255,0.3) 1px, transparent 1px)",
                  backgroundSize: "20px 20px",
                }}
              />

              {/* Active Status - Top Right Corner */}
              <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 z-10">
                <button
                  type="button"
                  onClick={handleToggleActive}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 shadow-lg ${formData.isActive
                    ? "bg-emerald-500/95 backdrop-blur-sm text-white border border-emerald-400/50 hover:bg-emerald-500"
                    : "bg-slate-500/95 backdrop-blur-sm text-white border border-slate-400/50 hover:bg-slate-500"
                    }`}
                >
                  {formData.isActive ? (
                    <>
                      <IoCheckmarkCircleOutline className="h-3.5 w-3.5" />
                      <span>Active</span>
                    </>
                  ) : (
                    <>
                      <IoPowerOutline className="h-3.5 w-3.5" />
                      <span>Inactive</span>
                    </>
                  )}
                </button>
                <p className="text-[10px] text-white/80 text-right whitespace-nowrap drop-shadow-md">
                  {formData.isActive
                    ? "Visible to Doctors"
                    : "Hidden from Doctors"}
                </p>
              </div>

              <div className="relative flex flex-col items-center gap-4 sm:gap-5">
                {/* Profile Picture - Centered */}
                <div className="relative">
                  <div className="relative h-24 w-24 sm:h-28 sm:w-28">
                    <img
                      src={formData.profileImage || avatarFallback}
                      alt={fullName}
                      className="h-full w-full rounded-full object-cover ring-2 ring-white/50 shadow-lg bg-slate-100"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = avatarFallback;
                      }}
                    />
                                      </div>
                </div>

                {isEditing && (
                  <ImagePicker onChange={handleProfileImageChange} className="w-full" />
                )}

                {/* Name - Centered */}
                <h1 className="text-xl sm:text-2xl font-bold text-white text-center">
                  {fullName}
                </h1>

                {/* Email - Centered */}
                <p className="text-sm sm:text-base text-white/90 text-center truncate max-w-full">
                  {formData.email}
                </p>

                {/* Demographic/Status Info - Small Rounded Buttons */}
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/20 backdrop-blur-sm px-3 py-1.5 text-xs sm:text-sm font-semibold text-white border border-white/30">
                    <IoPersonOutline className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    {formData.gender
                      ? formData.gender.charAt(0).toUpperCase() +
                      formData.gender.slice(1)
                      : "Not set"}
                  </span>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(true);
                      setActiveSection("personal");
                    }}
                    className="mt-2 w-full flex items-center justify-center gap-2 rounded-lg bg-white/20 backdrop-blur-sm px-4 py-3 text-sm font-semibold text-white border border-white/30 transition-all hover:bg-white/30 active:scale-95"
                  >
                    <IoCreateOutline className="h-4 w-4" />
                    Edit Profile
                  </button>
                )}
              </div>
            </div>

            {referralInfo.code && (
              <ShareReferralCard
                referralCode={referralInfo.code}
                referralCount={referralInfo.count}
                className="mt-4"
              />
            )}
          </div>

          {/* Right Column - Information Sections */}
          <div className="min-w-0">
            <FollowStats className="mb-4" />
            <ApprovalSubmission
              refreshKey={savedVersion}
              isEditing={isEditing}
              onOpenSection={setActiveSection}
            />

            {/* Desktop Section Header */}
            <div className="hidden lg:flex items-center justify-between gap-4 mb-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-lg shadow-slate-200/60">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CurrentSectionIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900">
                    {currentSection.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {currentSection.description}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      <IoCloseOutline className="h-4 w-4" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={isSaving}
                      className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-[var(--color-primary-dark)] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSaving ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-r-transparent"></div>
                      ) : (
                        <IoCheckmarkCircleOutline className="h-4 w-4" />
                      )}
                      {isSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </>
                ) : (
                  currentSection.editable && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection(currentSection.id);
                        setIsEditing(true);
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-[var(--color-primary-dark)]"
                    >
                      <IoCreateOutline className="h-4 w-4" />
                      Edit Profile
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Doctor Personal Information */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 overflow-hidden ${activeSection === "personal" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(
                    activeSection === "personal" ? null : "personal",
                  )
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  Doctor Personal Information
                </h2>
                {activeSection === "personal" || isEditing ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {(activeSection === "personal" || isEditing) && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-3 sm:pt-4">
                    {isCentreProfile && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Centre Name
                        </label>
                        {isEditing ? (
                          <input
                            type="text"
                            value={formData.clinicDetails?.name || ""}
                            onChange={(e) =>
                              handleInputChange("clinicDetails.name", e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                        ) : (
                          <p className="text-sm sm:text-base font-semibold text-slate-900">
                            {centreName || "Not set"}
                          </p>
                        )}
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        First Name
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          value={formData.firstName}
                          onChange={(e) =>
                            handleInputChange("firstName", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">
                          {formData.firstName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Last Name
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          value={formData.lastName}
                          onChange={(e) =>
                            handleInputChange("lastName", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">
                          {formData.lastName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Gender
                      </label>
                      {isEditing ? (
                        <select
                          value={formData.gender}
                          onChange={(e) =>
                            handleInputChange("gender", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        >
                          <option value="">Select Gender</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                          <option value="prefer_not_to_say">
                            Prefer not to say
                          </option>
                        </select>
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">
                          {formData.gender
                            ? formData.gender.charAt(0).toUpperCase() +
                            formData.gender.slice(1)
                            : "Not set"}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Email
                      </label>
                      {isEditing ? (
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) =>
                            handleInputChange("email", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-sm text-slate-700">
                          <IoMailOutline className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate font-medium">
                            {formData.email}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Phone
                      </label>
                      {isEditing ? (
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) =>
                            handleInputChange("phone", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-sm text-slate-700">
                          <IoCallOutline className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="font-medium">{formData.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Professional Details */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 ${activeSection === "professional" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(
                    activeSection === "professional" ? null : "professional",
                  )
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  Professional Details
                </h2>
                {activeSection === "professional" || isEditing ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {(activeSection === "professional" || isEditing) && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6 space-y-4 sm:space-y-5 pt-4 sm:pt-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Specialization
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          value={formData.specialization}
                          onChange={(e) =>
                            handleInputChange("specialization", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">
                          {formData.specialization}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        License Number
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          value={formData.licenseNumber}
                          onChange={(e) =>
                            handleInputChange("licenseNumber", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">
                          {formData.licenseNumber}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Experience (Years)
                      </label>
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          value={formData.experienceYears || ""}
                          placeholder="0"
                          onChange={(e) =>
                            handleInputChange(
                              "experienceYears",
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">
                          {formData.experienceYears || 0} years
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2 space-y-4">
                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 px-1">
                        <IoBriefcaseOutline className="h-4 w-4 text-primary" />
                        Fee Management Structures
                      </h3>

                      <div className="grid grid-cols-1 max-w-xl gap-4">
                        {/* In-Person Fee */}
                        <div className="bg-slate-50/80 p-5 rounded-xl border border-slate-200">
                          <h4 className="text-base font-bold text-[#1B9A2F] mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                            <IoPersonOutline className="h-3.5 w-3.5" />
                            In-Person
                          </h4>
                          <div className="space-y-3">
                              <div>
                                <label className="mb-1 block text-sm font-bold uppercase tracking-wide text-slate-500">
                                  Base Fee (₹)
                                </label>
                                {isEditing ? (
                                  <input
                                    type="number"
                                    min="0"
                                    value={formData.fees.inPerson.original || ""}
                                    onChange={(e) =>
                                      handleInputChange(
                                        "fees.inPerson.original",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-900 transition focus:ring-2 focus:ring-primary/20"
                                  />
                                ) : (
                                  <p className="text-lg font-bold text-slate-900">
                                    ₹{formData.fees.inPerson.original || 0}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="mb-1 block text-sm font-bold uppercase tracking-wide text-slate-500">
                                  Discount (₹)
                                </label>
                                {isEditing ? (
                                  <input
                                    type="number"
                                    min="0"
                                    value={formData.fees.inPerson.discount || ""}
                                    onChange={(e) =>
                                      handleInputChange(
                                        "fees.inPerson.discount",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-900 transition focus:ring-2 focus:ring-primary/20"
                                  />
                                ) : (
                                  <p className="text-lg font-bold text-emerald-600">
                                    ₹{formData.fees.inPerson.discount || 0}
                                  </p>
                                )}
                              </div>
                              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                                <span className="text-sm font-bold text-slate-500 uppercase">
                                  Final
                                </span>
                                <span className="text-xl font-black text-primary">
                                  ₹{formData.fees.inPerson.final}
                                </span>
                              </div>
                              <div className="pt-2 border-t border-slate-200">
                                {isEditing ? (
                                  <div>
                                    <label className="mb-1 block text-sm font-bold uppercase tracking-wide text-slate-500">
                                      Follow-up Consultation (₹)
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      value={formData.fees.followUp || ""}
                                      onChange={(e) =>
                                        handleInputChange(
                                          "fees.followUp",
                                          e.target.value === ""
                                            ? 0
                                            : Math.max(0, Number(e.target.value) || 0),
                                        )
                                      }
                                      placeholder="0"
                                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-900 transition focus:ring-2 focus:ring-primary/20"
                                    />
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-bold text-slate-500 uppercase">
                                      Follow-up Consultation
                                    </span>
                                    <span className="text-base font-bold text-slate-900">
                                      {Number(formData.fees.followUp) > 0
                                        ? `₹${formData.fees.followUp}`
                                        : "Not set"}
                                    </span>
                                  </div>
                                )}
                              </div>
                              {isEditing && (
                                <div className="pt-2 border-t border-slate-200">
                                  <label className="mb-1 block text-sm font-bold uppercase tracking-wide text-slate-500">
                                    Confirm Slot %
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={formData.fees.inPerson.confirmSlotPercentage || ""}
                                    onChange={(e) =>
                                      handleInputChange(
                                        "fees.inPerson.confirmSlotPercentage",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-900 transition focus:ring-2 focus:ring-primary/20"
                                  />
                                {formData.fees.inPerson.confirmSlotPercentage >
                                  0 && (
                                    <p className="mt-1 text-sm text-slate-600">
                                      Confirm Slot Amount: ₹
                                      {Math.round(
                                        (formData.fees.inPerson.final *
                                          (formData.fees.inPerson
                                            .confirmSlotPercentage || 0)) /
                                        100,
                                      )}
                                    </p>
                                  )}
                              </div>
                            )}
                            {!isEditing &&
                              formData.fees.inPerson.confirmSlotPercentage >
                              0 && (
                                <div className="pt-2 border-t border-slate-200">
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-bold text-slate-500 uppercase">
                                      Confirm Slot
                                    </span>
                                    <span className="text-sm font-bold text-amber-600">
                                      ₹
                                      {formData.fees.inPerson
                                        .confirmSlotAmount ||
                                        Math.round(
                                          (formData.fees.inPerson.final *
                                            (formData.fees.inPerson
                                              .confirmSlotPercentage || 0)) /
                                          100,
                                        )}{" "}
                                      (
                                      {
                                        formData.fees.inPerson
                                          .confirmSlotPercentage
                                      }
                                      %)
                                    </span>
                                  </div>
                                </div>
                              )}
                            {/* COD Toggle */}
                            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                              <span className="text-sm font-bold text-slate-500 uppercase">
                                COD (Pay at Clinic)
                              </span>

                              {isEditing ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleInputChange(
                                      "fees.inPerson.codEnabled",
                                      !formData.fees.inPerson.codEnabled,
                                    )
                                  }
                                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors
        ${formData.fees.inPerson.codEnabled ? "bg-emerald-500" : "bg-slate-300"}`}
                                >
                                  <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform
          ${formData.fees.inPerson.codEnabled ? "translate-x-4" : "translate-x-1"}`}
                                  />
                                </button>
                              ) : (
                                <span
                                  className={`text-sm font-bold px-2 py-0.5 rounded
        ${formData.fees.inPerson.codEnabled
                                      ? "text-emerald-700 bg-emerald-50"
                                      : "text-slate-600 bg-slate-100"
                                    }`}
                                >
                                  {formData.fees.inPerson.codEnabled
                                    ? "Enabled"
                                    : "Disabled"}
                                </span>
                              )}
                            </div>

                            {isEditing && (
                              <div className="pt-2 border-t border-slate-200">
                                <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-slate-500">
                                  Select Days
                                </label>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                  {[
                                    "Monday",
                                    "Tuesday",
                                    "Wednesday",
                                    "Thursday",
                                    "Friday",
                                    "Saturday",
                                    "Sunday",
                                  ].map((day) => (
                                    <label
                                      key={day}
                                      className="flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={
                                          formData.fees.inPerson.selectedDays?.includes(
                                            day,
                                          ) || false
                                        }
                                        onChange={(e) => {
                                          const currentDays =
                                            formData.fees.inPerson
                                              .selectedDays || [];
                                          const newDays = e.target.checked
                                            ? [...currentDays, day]
                                            : currentDays.filter(
                                              (d) => d !== day,
                                            );
                                          handleInputChange(
                                            "fees.inPerson.selectedDays",
                                            newDays,
                                          );
                                        }}
                                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-1 focus:ring-primary"
                                      />
                                      <span className="text-sm text-slate-700">
                                        {day.substring(0, 3)}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            )}
                            {!isEditing &&
                              formData.fees.inPerson.selectedDays &&
                              formData.fees.inPerson.selectedDays.length >
                              0 && (
                                <div className="pt-2 border-t border-slate-200">
                                  <p className="text-sm text-slate-500 mb-1">
                                    Selected Days:
                                  </p>
                                  <p className="text-sm text-slate-700">
                                    {formData.fees.inPerson.selectedDays.join(
                                      ", ",
                                    )}
                                  </p>
                                </div>
                              )}
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-semibold uppercase tracking-wide text-slate-500">
                      Qualification
                    </label>
                    {isEditing ? (
                      <input
                        type="text"
                        value={formData.qualification || ""}
                        onChange={(e) =>
                          handleInputChange("qualification", e.target.value)
                        }
                        placeholder="e.g., MBBS, MD (Cardiology)"
                        className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                      />
                    ) : (
                      <p className="text-sm font-semibold text-slate-900">
                        {formData.qualification || "Not set"}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Bio
                    </label>
                    {isEditing ? (
                      <textarea
                        value={formData.bio || ""}
                        onChange={(e) =>
                          handleInputChange("bio", e.target.value)
                        }
                        rows="2"
                        placeholder="Write about your experience and expertise..."
                        className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2 resize-none"
                      />
                    ) : (
                      <p className="text-sm text-slate-700 leading-snug">
                        {formData.bio || "Not set"}
                      </p>
                    )}
                  </div>

                  {/* Education */}
                  <div className="pt-4 sm:pt-5 border-t border-slate-200">
                    <h3 className="mb-2 sm:mb-3 text-xs sm:text-sm font-semibold text-slate-900">
                      Education
                    </h3>
                    {formData.education && formData.education.length > 0 ? (
                      <div className="space-y-2 sm:space-y-3">
                        {formData.education.map((edu, index) => (
                          <div
                            key={index}
                            className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 sm:p-3 hover:bg-slate-50 transition-colors"
                          >
                            {isEditing ? (
                              <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    placeholder="Institution"
                                    value={edu.institution || ""}
                                    onChange={(e) =>
                                      handleArrayItemChange(
                                        "education",
                                        index,
                                        "institution",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Degree"
                                    value={edu.degree || ""}
                                    onChange={(e) =>
                                      handleArrayItemChange(
                                        "education",
                                        index,
                                        "degree",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    pattern="\d*"
                                    maxLength={4}
                                    placeholder="Year"
                                    value={edu.year || ""}
                                    onChange={(e) =>
                                      handleArrayItemChange(
                                        "education",
                                        index,
                                        "year",
                                        e.target.value.replace(/\D/g, "")
                                      )
                                    }
                                    onKeyPress={(e) => {
                                      if (!/\d/.test(e.key)) {
                                        e.preventDefault()
                                      }
                                    }}
                                    className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleArrayRemove("education", index)
                                    }
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-red-200 bg-white text-red-600 transition hover:bg-red-50"
                                  >
                                    <IoTrashOutline className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {edu.institution}
                                  </p>
                                  <p className="mt-0.5 text-[10px] text-slate-600 truncate">
                                    {edu.degree}
                                  </p>
                                  {edu.year && (
                                    <p className="mt-0.5 text-[10px] text-slate-500">
                                      Year: {edu.year}
                                    </p>
                                  )}
                                </div>
                                <IoSchoolOutline className="h-4 w-4 text-primary shrink-0" />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No education records
                      </p>
                    )}
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() =>
                          handleArrayAdd("education", {
                            institution: "",
                            degree: "",
                            year: "",
                          })
                        }
                        className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:bg-slate-50"
                      >
                        <IoAddOutline className="h-3.5 w-3.5" />
                        Add Education
                      </button>
                    )}
                  </div>

                  {/* Languages & Consultation Modes */}
                  <div className="pt-4 sm:pt-5 border-t border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                      <div>
                        <h3 className="mb-2 text-xs font-semibold text-slate-900">
                          Languages
                        </h3>
                        {formData.languages && formData.languages.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {formData.languages.map((lang, index) => (
                              <span
                                key={index}
                                className="inline-flex items-center gap-1 rounded-full bg-[rgba(27, 154, 47,0.1)] px-2 py-0.5 text-[10px] font-semibold text-primary"
                              >
                                <IoLanguageOutline className="h-2.5 w-2.5 shrink-0" />
                                {lang}
                                {isEditing && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleArrayRemove("languages", index)
                                    }
                                    className="ml-0.5 text-primary hover:text-[#0F6A1D] shrink-0"
                                  >
                                    <IoCloseOutline className="h-2.5 w-2.5" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            No languages added
                          </p>
                        )}
                        {isEditing && (
                          <div className="mt-2 flex gap-1.5">
                            <input
                              ref={languageInputRef}
                              type="text"
                              placeholder="Add language"
                              onKeyDown={(e) => {
                                if (
                                  e.key === "Enter" &&
                                  e.target.value.trim()
                                ) {
                                  handleArrayAdd(
                                    "languages",
                                    e.target.value.trim(),
                                  );
                                  e.target.value = "";
                                }
                              }}
                              className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  languageInputRef.current &&
                                  languageInputRef.current.value &&
                                  languageInputRef.current.value.trim()
                                ) {
                                  handleArrayAdd(
                                    "languages",
                                    languageInputRef.current.value.trim(),
                                  );
                                  languageInputRef.current.value = "";
                                }
                              }}
                              className="flex items-center justify-center rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--color-primary-dark)] shrink-0"
                            >
                              <IoAddOutline className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        <div className="mt-4">
                          <h3 className="mb-2 text-xs font-semibold text-slate-900">
                            Services Provided
                          </h3>
                          {formData.services && formData.services.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {formData.services.map((service, index) => (
                                <span
                                  key={`${service}-${index}`}
                                  className="inline-flex items-center gap-1 rounded-full bg-[rgba(27, 154, 47,0.1)] px-2 py-0.5 text-[10px] font-semibold text-primary"
                                >
                                  <IoBriefcaseOutline className="h-2.5 w-2.5 shrink-0" />
                                  {service}
                                  {isEditing && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleArrayRemove("services", index)
                                      }
                                      className="ml-0.5 text-primary hover:text-[#0F6A1D] shrink-0"
                                    >
                                      <IoCloseOutline className="h-2.5 w-2.5" />
                                    </button>
                                  )}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              No services selected
                            </p>
                          )}

                          {isEditing && (
                            <div className="mt-2 relative" ref={servicesDropdownRef}>
                              <input
                                type="text"
                                value={serviceSearchTerm}
                                onChange={(e) => {
                                  setServiceSearchTerm(e.target.value);
                                  setShowServicesDropdown(true);
                                }}
                                onFocus={() => setShowServicesDropdown(true)}
                                placeholder="Search services from admin list"
                                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                              />

                              {showServicesDropdown && (
                                <div className="absolute z-50 mt-1 w-full max-h-52 overflow-auto rounded-md border border-slate-200 bg-white shadow-lg">
                                  {filteredServices.length > 0 ? (
                                    <div className="py-1">
                                      {filteredServices.map((service) => (
                                        <button
                                          key={service}
                                          type="button"
                                          onClick={() => {
                                            handleArrayAdd("services", service);
                                            setServiceSearchTerm("");
                                          }}
                                          className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-primary hover:text-white transition-colors flex items-center gap-1.5"
                                        >
                                          <IoBriefcaseOutline className="h-3.5 w-3.5 shrink-0" />
                                          <span className="truncate">{service}</span>
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="px-3 py-2 text-xs text-slate-500">
                                      {serviceSearchTerm
                                        ? "No matching services found"
                                        : "No more services available"}
                                    </div>
                                  )}
                                </div>
                              )}
                              <p className="mt-1 text-[10px] text-slate-500">
                                Select only from services configured by admin.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="mb-2 text-xs font-semibold text-slate-900">
                          Consultation Mode
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-100 shadow-sm">
                          <IoPersonOutline className="h-3 w-3 shrink-0" />
                          In Person
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Clinic Information */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 overflow-hidden ${activeSection === "clinic" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(activeSection === "clinic" ? null : "clinic")
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  Clinic Information
                </h2>
                {activeSection === "clinic" || isEditing ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {(activeSection === "clinic" || isEditing) && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6 space-y-3 sm:space-y-4 pt-4 sm:pt-5">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Clinic Name
                    </label>
                    {isEditing ? (
                      <input
                        type="text"
                        value={formData.clinicDetails?.name || ""}
                        onChange={(e) =>
                          handleInputChange(
                            "clinicDetails.name",
                            e.target.value,
                          )
                        }
                        className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                      />
                    ) : (
                      <p className="text-sm font-semibold text-slate-900">
                        {formData.clinicDetails?.name || "Not set"}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Clinic Address
                    </label>
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="Address Line 1"
                          value={formData.clinicDetails?.address?.line1 || ""}
                          onChange={(e) =>
                            handleInputChange(
                              "clinicDetails.address.line1",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                        <input
                          type="text"
                          placeholder="Address Line 2 (Optional)"
                          value={formData.clinicDetails?.address?.line2 || ""}
                          onChange={(e) =>
                            handleInputChange(
                              "clinicDetails.address.line2",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <SearchableSelect
                            ariaLabel="State"
                            placeholder="Select State"
                            searchPlaceholder="Search state..."
                            value={formData.clinicDetails?.address?.state || ""}
                            options={[
                              ...(formData.clinicDetails?.address?.state &&
                              !statesList.some((s) => s.name === formData.clinicDetails.address.state)
                                ? [formData.clinicDetails.address.state]
                                : []),
                              ...statesList.map((s) => s.name),
                            ]}
                            onChange={(nextState) => {
                              handleInputChange("clinicDetails.address.state", nextState);
                              handleInputChange("clinicDetails.address.city", "");
                            }}
                            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:border-slate-300 focus:outline-none focus:ring-2"
                          />
                          <SearchableSelect
                            ariaLabel="City"
                            placeholder="Select City"
                            searchPlaceholder="Search city..."
                            disabled={!formData.clinicDetails?.address?.state}
                            value={formData.clinicDetails?.address?.city || ""}
                            options={[
                              ...(formData.clinicDetails?.address?.city &&
                              !citiesList.some((c) => c.name === formData.clinicDetails.address.city)
                                ? [formData.clinicDetails.address.city]
                                : []),
                              ...citiesList.map((c) => c.name),
                            ]}
                            onChange={(nextCity) =>
                              handleInputChange("clinicDetails.address.city", nextCity)
                            }
                            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:border-slate-300 focus:outline-none focus:ring-2"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="Postal Code"
                            value={
                              formData.clinicDetails?.address?.postalCode || ""
                            }
                            onChange={(e) =>
                              handleInputChange(
                                "clinicDetails.address.postalCode",
                                e.target.value.replace(/\D/g, "").slice(0, 6),
                              )
                            }
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                          />
                          <input
                            type="text"
                            placeholder="Country"
                            value={
                              formData.clinicDetails?.address?.country || ""
                            }
                            onChange={(e) =>
                              handleInputChange(
                                "clinicDetails.address.country",
                                e.target.value,
                              )
                            }
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 text-sm text-slate-700">
                        <IoLocationOutline className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400" />
                        <span className="break-words font-medium">
                          {formatAddress(formData.clinicDetails?.address)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Clinic Images */}
                  <div>
                    <label className="mb-2 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Clinic/Hospital Images
                    </label>

                    {/* Display existing images */}
                    {formData.clinicDetails?.images && formData.clinicDetails.images.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                        {formData.clinicDetails.images.map((image, index) => (
                          <div key={index} className="relative group rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                            <img
 onClick={() => openFileViewer(normalizeImageUrl(image.url || image), `Clinic ${index + 1}`)}
 style={{ cursor: "zoom-in" }}
                              src={normalizeImageUrl(image.url || image)}
                              alt={`Clinic ${index + 1}`}
                              className="w-full h-24 sm:h-32 object-cover"
                            />
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  const updatedImages = formData.clinicDetails.images.filter((_, i) => i !== index);
                                  handleInputChange('clinicDetails.images', updatedImages);
                                }}
                                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <IoTrashOutline className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Upload new images */}
                    {isEditing && (
                      <div>
                        <ImagePicker onChange={handleClinicImagesChange} multiple />
                        <p className="mt-1 text-[9px] text-slate-500">
                          Upload multiple images of your clinic/hospital (Max 5 images)
                        </p>
                      </div>
                    )}

                    {!isEditing && (!formData.clinicDetails?.images || formData.clinicDetails.images.length === 0) && (
                      <p className="text-xs text-slate-500 italic">No clinic images uploaded</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sessions & Timings */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 overflow-hidden ${activeSection === "timings" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(
                    activeSection === "timings" ? null : "timings",
                  )
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  Sessions & Timings
                </h2>
                {activeSection === "timings" || isEditing ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {(activeSection === "timings" || isEditing) && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6 space-y-4 sm:space-y-5 pt-4 sm:pt-5">
                  <ClinicTimings
                    isEditing={isEditing}
                    selectedDays={formData.availabilitySlots?.inPersonSelectedDays || []}
                    daySlots={formData.availabilitySlots?.inPerson || []}
                    onChange={(selectedDays, daySlots) =>
                      setFormData((prev) => ({
                        ...prev,
                        availabilitySlots: {
                          ...prev.availabilitySlots,
                          inPerson: daySlots,
                          inPersonSelectedDays: selectedDays,
                          selectedDays,
                        },
                      }))
                    }
                  />

                  {/* Average Consultation Minutes */}
                  <div className="border-t border-slate-200 pt-4 sm:pt-5">
                    <h3 className="mb-2 sm:mb-3 text-xs sm:text-sm font-semibold text-slate-900">
                      Average Consultation Time Per Patient
                    </h3>
                    <p className="mb-2 text-[10px] sm:text-xs text-slate-500">
                      Set the approximate time (in minutes) you spend per
                      patient during consultations. This helps in scheduling and
                      queue management.
                    </p>
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <input
                            type="number"
                            min="0"
                            max="60"
                            value={formData.averageConsultationMinutes ?? ""}
                            onChange={(e) => {
                              const inputValue = e.target.value;

                              // Allow empty input while typing
                              if (inputValue === "") {
                                handleInputChange(
                                  "averageConsultationMinutes",
                                  "",
                                );
                                return;
                              }

                              // Parse the number
                              const numValue = parseInt(inputValue, 10);

                              // If it's a valid number and within range
                              if (
                                !isNaN(numValue) &&
                                numValue >= 0 &&
                                numValue <= 60
                              ) {
                                handleInputChange(
                                  "averageConsultationMinutes",
                                  numValue,
                                );
                              }
                            }}
                            onBlur={(e) => {
                              // On blur, ensure we have a valid value (default to 20 if empty)
                              const inputValue = e.target.value.trim();
                              if (inputValue === "") {
                                handleInputChange(
                                  "averageConsultationMinutes",
                                  20,
                                );
                              } else {
                                const numValue = parseInt(inputValue, 10);
                                if (
                                  isNaN(numValue) ||
                                  numValue < 0 ||
                                  numValue > 60
                                ) {
                                  handleInputChange(
                                    "averageConsultationMinutes",
                                    20,
                                  );
                                } else {
                                  handleInputChange(
                                    "averageConsultationMinutes",
                                    numValue,
                                  );
                                }
                              }
                            }}
                            className="w-24 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 transition hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                          <span className="text-xs sm:text-sm font-medium text-slate-700">
                            minutes
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          Range: 0 - 60 minutes
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 sm:p-3">
                        <IoTimeOutline className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0" />
                        <span className="text-sm sm:text-base font-semibold text-slate-900">
                          {stableAverageConsultationMinutes} minutes per patient
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* KYC & Verification */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 overflow-hidden ${activeSection === "kyc" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(activeSection === "kyc" ? null : "kyc")
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  KYC & Verification
                </h2>
                {activeSection === "kyc" ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {activeSection === "kyc" && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6 space-y-3 sm:space-y-4 pt-4 sm:pt-5">
                  <div className="rounded-lg border border-slate-200 bg-gradient-to-br from-slate-50 to-slate-100/50 p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <IoShieldCheckmarkOutline className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-xs font-semibold text-slate-900">
                        Verification Status
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${formData.status === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : formData.status === "pending"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                        }`}
                    >
                      {formData.status
                        ? formData.status.charAt(0).toUpperCase() +
                        formData.status.slice(1)
                        : "Not Verified"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Uploaded Documents */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 overflow-hidden ${activeSection === "documents" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(
                    activeSection === "documents" ? null : "documents",
                  )
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  Uploaded Documents
                </h2>
                {activeSection === "documents" ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {(activeSection === "documents" || isEditing) && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6 space-y-3 sm:space-y-4 pt-4 sm:pt-5">
                  <div className="flex justify-end lg:hidden">
                    <button
                      type="button"
                      onClick={() => window.history.back()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <IoArrowBackOutline className="h-3.5 w-3.5" />
                      Back
                    </button>
                  </div>
                  {formData.documents &&
                    Array.isArray(formData.documents) &&
                    formData.documents.length > 0 ? (
                    <div className="space-y-2">
                      {formData.documents.map((doc, index) => {
                        const normalizedUrl = normalizeImageUrl(
                          doc.fileUrl || "",
                        );
                        return (
                          <div
                            key={index}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <IoDocumentTextOutline className="h-5 w-5 text-primary flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <span className="text-sm font-medium text-slate-700 block truncate">
                                  {doc.name || "Document"}
                                </span>
                                {doc.uploadedAt && (
                                  <span className="text-xs text-slate-500">
                                    Uploaded: {formatDate(doc.uploadedAt)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {normalizedUrl && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleViewDocument(doc.fileUrl, doc.name)}
                                    className="text-xs font-medium text-primary hover:underline flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0"
                                  >
                                    <IoEyeOutline className="h-4 w-4" />
                                    View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownload(doc.fileUrl, doc.name)}
                                    className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0"
                                  >
                                    <IoDownloadOutline className="h-4 w-4" />
                                    Download
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/50 p-6 sm:p-8 text-center">
                      <IoDocumentTextOutline className="h-10 w-10 sm:h-14 sm:w-14 text-slate-400 mx-auto mb-3" />
                      <p className="text-sm sm:text-base font-semibold text-slate-700 mb-1">
                        No documents uploaded
                      </p>
                      <p className="text-xs sm:text-sm text-slate-500">
                        Upload verification documents (PDF or image)
                      </p>
                    </div>
                  )}

                  {isEditing && (
                    <div className="pt-2">
                      <label
                        htmlFor="document-upload-input"
                        className="w-full flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-primary bg-white px-2 sm:px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/5 cursor-pointer shadow-sm"
                      >
                        <IoAddOutline className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                        <span>Upload Document</span>
                        <input
                          type="file"
                          accept={DOCUMENT_ACCEPT}
                          onChange={handleDocumentUpload}
                          className="hidden"
                          id="document-upload-input"
                          multiple
                        />
                      </label>
                      <ImagePicker onChange={handleDocumentUpload} multiple maxBytes={1024 * 1024} className="mt-2" />
                      <p className="text-[10px] sm:text-xs text-slate-500 text-center mt-2">
                        PDF (max 5MB), JPG, PNG or WEBP. Maximum 10 documents.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Support History */}
            <div className={`rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50 overflow-hidden ${activeSection === "support" ? "lg:shadow-lg" : "lg:hidden"}`}>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(
                    activeSection === "support" ? null : "support",
                  )
                }
                className="lg:hidden w-full flex items-center justify-between px-3 sm:px-5 lg:px-4 py-3 sm:py-4 lg:py-3 hover:bg-slate-50/50 transition-colors"
              >
                <h2 className="text-sm sm:text-base lg:text-base font-bold text-slate-900">
                  Support History
                </h2>
                {activeSection === "support" ? (
                  <IoChevronUpOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                ) : (
                  <IoChevronDownOutline className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 shrink-0" />
                )}
              </button>

              {activeSection === "support" && (
                <div className="px-3 sm:px-5 pb-4 sm:pb-5 border-t border-slate-100 lg:border-t-0 lg:p-6 space-y-3 sm:space-y-4 pt-4 sm:pt-5">
                  <SupportHistory role="doctor" />
                </div>
              )}
            </div>

            <ChangePasswordCard
              className="mt-6"
              hasPassword={Boolean(formData.hasPassword)}
              onSave={updateDoctorPassword}
              onSuccess={() => setFormData((prev) => ({ ...prev, hasPassword: true }))}
            />

            {!isEditing && (
              <AccountActions
                className="mt-8"
                onSignOut={handleSignOut}
                onDelete={async (reason) => {
                  const { deleteDoctorAccount } = await import("../doctor-services/doctorService");
                  await deleteDoctorAccount(reason);
                }}
              />
            )}

            {/* Save bar - Mobile: stays above the tab bar while editing, moves inline when keyboard is open */}
            {isEditing && (
              <div className={`${keyboardOpen ? "static mt-6 border-t border-slate-200 bg-white pt-4" : "fixed inset-x-0 bottom-[calc(3.8rem+var(--app-safe-bottom))] z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:bottom-0"} flex gap-3 lg:hidden`}>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex-1 rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-1 rounded-xl bg-primary py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            )}

          </div>
        </div>
      </section>
    </>
  );
};

// Support History Component
const SupportHistory = ({ role }) => {
  const [supportRequests, setSupportRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    let active = true;

    const fetchSupportHistory = async ({ silent = false } = {}) => {
      try {
        if (!silent) setIsLoading(true);
        const response = await getSupportTickets({ page: 1, limit: 20 });

        let tickets = [];
        if (Array.isArray(response)) {
          tickets = response;
        } else if (Array.isArray(response?.items)) {
          tickets = response.items;
        } else if (response && response.success && response.data) {
          if (Array.isArray(response.data)) {
            tickets = response.data;
          } else if (Array.isArray(response.data.items)) {
            tickets = response.data.items;
          } else if (Array.isArray(response.data.tickets)) {
            tickets = response.data.tickets;
          }
        }

        const transformedTickets = tickets.map((ticket) => {
          const latestResponse = Array.isArray(ticket.responses) && ticket.responses.length > 0
            ? ticket.responses[ticket.responses.length - 1]
            : null;
          return {
            id: ticket._id || ticket.id,
            _id: ticket._id || ticket.id,
            note: ticket.subject || ticket.message || ticket.note || "",
            subject: ticket.subject || "",
            message: ticket.message || "",
            status: ticket.status || "open",
            createdAt: ticket.createdAt || ticket.date || new Date().toISOString(),
            updatedAt: ticket.updatedAt || ticket.createdAt || new Date().toISOString(),
            adminNote:
              ticket.adminNote ||
              ticket.response ||
              ticket.adminResponse ||
              latestResponse?.message ||
              "",
            priority: ticket.priority || "medium",
          };
        });

        if (active) {
          setSupportRequests(Array.isArray(transformedTickets) ? transformedTickets : []);
        }
      } catch (error) {
        console.error("Error fetching support history:", error);
        if (!silent) toast.error("Failed to load support history");
        if (active && !silent) setSupportRequests([]);
      } finally {
        if (active && !silent) setIsLoading(false);
      }
    };

    fetchSupportHistory();

    const onRefresh = () => fetchSupportHistory({ silent: true });
    window.addEventListener("focus", onRefresh);

    let socket = null;
    try {
      socket = initSocket(role || "doctor");
      if (socket) {
        socket.on("support:ticket:created", onRefresh);
        socket.on("support:ticket:status:updated", onRefresh);
        socket.on("support:ticket:responded", onRefresh);
      }
    } catch {
      // Ignore socket initialization errors
    }

    return () => {
      active = false;
      window.removeEventListener("focus", onRefresh);
      if (socket) {
        socket.off("support:ticket:created", onRefresh);
        socket.off("support:ticket:status:updated", onRefresh);
        socket.off("support:ticket:responded", onRefresh);
      }
    };
  }, [role, toast]);

  const getStatusBadge = (status) => {
    const statusConfig = {
      open: { label: "Open", color: "bg-amber-100 text-amber-800" },
      pending: { label: "Pending", color: "bg-yellow-100 text-yellow-800" },
      in_progress: { label: "In Progress", color: "bg-blue-100 text-blue-800" },
      resolved: { label: "Resolved", color: "bg-green-100 text-green-800" },
      closed: { label: "Closed", color: "bg-slate-100 text-slate-800" },
    };
    const config = statusConfig[status] || statusConfig.open;
    return (
      <span
        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${config.color}`}
      >
        {config.label}
      </span>
    );
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Ensure supportRequests is always an array
  const safeSupportRequests = Array.isArray(supportRequests)
    ? supportRequests
    : [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (safeSupportRequests.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
        <p className="text-sm font-medium text-slate-600">
          No support requests yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Your support request history will appear here
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {safeSupportRequests.map((request, index) => (
        <div
          key={
            request._id ||
            request.id ||
            `support-${index}-${request.createdAt || Date.now()}`
          }
          className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4"
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <p className="text-sm font-medium text-slate-900 flex-1">
              {request.note ||
                request.message ||
                request.subject ||
                "Support Request"}
            </p>
            {getStatusBadge(request.status)}
          </div>
          {request.adminNote && (
            <div className="mt-2 rounded bg-blue-50 p-2">
              <p className="text-xs font-semibold text-blue-900">
                Admin Response:
              </p>
              <p className="mt-1 text-xs text-blue-800">{request.adminNote}</p>
            </div>
          )}
          <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
            <span>Submitted: {formatDate(request.createdAt)}</span>
            {request.updatedAt && request.updatedAt !== request.createdAt && (
              <span>Updated: {formatDate(request.updatedAt)}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default DoctorProfile;
