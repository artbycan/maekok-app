// app/page.tsx
"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import axios from "axios";
import dynamic from "next/dynamic";
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Command,
  CommandInput,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  CalendarIcon,
  Search,
  Filter,
  X,
  Check,
  ChevronsUpDown,
  Download,
  BarChart,
  Users,
  Hospital,
  Activity,
  MapPin,
  Building,
  ListChecks,
  FileSpreadsheet,
  Info,
  Eye,
  Stethoscope,
  FileText,
  ImageDown,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { downloadCsv, downloadXlsx } from "@/lib/csv-export";
import {
  exportOnePageImage,
  exportOnePagePdf,
  type OnePageExportPayload,
} from "@/lib/onepage-export";
import type { FilterData } from "@/app/api/filters/route";
import type { MultiSeriesTrendData, TrendData } from "@/components/TrendsChart";
import type {
  HospitalSummaryRow,
  PdfIcd10SummaryRow,
  SurveillanceSummaryResponse,
} from "@/app/api/surveillance-summary/route";
import {
  DISEASE_GROUP_COLOR_MAP,
  getDiseaseGroupColor,
  getHospitalColor,
  getIcd10Color,
  getIcd10Description,
  HOSPITAL_COLOR_MAP,
  matchPdfIcd10Item,
  PDF_ICD10_ITEMS,
  SURVEILLANCE_DEFAULT_START_DATE,
  SURVEILLANCE_HOSPITAL_COUNT,
  SURVEILLANCE_PROVINCES,
} from "@/lib/surveillance-config";

const TrendsChart = dynamic(() => import("@/components/TrendsChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[400px] w-full" />,
});

// --- TYPE DEFINITIONS ---
interface HospitalOption {
  id: string;
  name: string;
  province: string;
  district: string;
}
interface ProvinceOption {
  id: string;
  name: string;
}
interface DistrictOption {
  name: string;
  province: string;
}
interface DiagcodeOption {
  code: string;
  group: string | null;
}
interface RawDataEntry {
  hospcode: string;
  hosname: string | null;
  provcode: string | null;
  provname: string | null;
  dist_name_th: string | null;
  date_serv: string;
  diagcode: string;
  groupname: string | null;
  total_count: string;
}
interface Metrics {
  totalCases: number;
  hospitalCount: number;
  topProvince: string;
  topGroup: string;
}
interface Top5Data {
  name: string;
  count: number;
}
interface Top5Response {
  topProvinces: Top5Data[];
  topHospitals: Top5Data[];
  topGroups: Top5Data[];
}

function getGuidelineStartDate(): Date {
  const [year, month, day] =
    SURVEILLANCE_DEFAULT_START_DATE.split("-").map(Number);
  return new Date(year, month - 1, day);
}

const PercentageProgressBar = ({
  value,
  color,
}: {
  value: number;
  color: string;
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center justify-end gap-2.5 min-w-[140px]">
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        {clamped > 0 && (
          <div
            className="h-full rounded-full animate-progress-bar"
            style={{
              width: `${clamped}%`,
              backgroundColor: color,
            }}
          />
        )}
      </div>
      <span className="w-11 text-right text-xs font-medium text-foreground/80 tabular-nums">
        {clamped.toFixed(1)}%
      </span>
    </div>
  );
};

function formatDateServ(dateValue: string): string {
  const datePart = dateValue.split("T")[0];
  const [year, month, day] = datePart.split("-").map(Number);
  if (!year || !month || !day) return dateValue;
  return format(new Date(year, month - 1, day), "dd MMM yyyy", { locale: th });
}

// --- REFACTORED UI COMPONENTS ---

const MetricCard = ({
  title,
  value,
  subtitle,
  icon,
  loading,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  loading: boolean;
}) => (
  <Card className="border border-border/80 bg-card shadow-xs hover:shadow-md transition-all duration-200">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium text-muted-foreground">
        {title}
      </CardTitle>
      <div className="rounded-lg bg-sky-50 dark:bg-sky-950/60 p-2 text-sky-600 dark:text-sky-400">
        {icon}
      </div>
    </CardHeader>
    <CardContent>
      {loading ? (
        <Skeleton className="h-8 w-3/4" />
      ) : (
        <>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">
            {typeof value === "number" ? value.toLocaleString() : value}
          </div>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
          )}
        </>
      )}
    </CardContent>
  </Card>
);

const HospitalColorDot = ({
  hospcode,
  color,
}: {
  hospcode?: string;
  color?: string;
}) => (
  <Hospital
    aria-hidden="true"
    className="w-4 h-4 shrink-0"
    style={{
      color: color || (hospcode ? getHospitalColor(hospcode) : "#64748b"),
    }}
  />
);

const DiseaseColorIcon = ({
  diagcode,
  group,
  color,
}: {
  diagcode?: string | null;
  group?: string | null;
  color?: string;
}) => (
  <Stethoscope
    aria-hidden="true"
    className="w-4 h-4 shrink-0"
    style={{
      color: color || getIcd10Color(diagcode, group),
    }}
  />
);

const Top5List = ({
  title,
  data,
  icon,
  loading,
  renderItemIcon,
}: {
  title: string;
  data: Top5Data[];
  icon: React.ReactNode;
  loading: boolean;
  renderItemIcon?: (name: string) => React.ReactNode;
}) => (
  <Card className="border border-border/80 bg-card shadow-xs h-full">
    <CardHeader className="pb-3 border-b border-border/50">
      <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
        <span className="rounded-md bg-sky-50 dark:bg-sky-950/60 p-1.5 text-sky-600 dark:text-sky-400">
          {icon}
        </span>
        {title}
      </CardTitle>
    </CardHeader>
    <CardContent className="pt-4">
      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {data.length > 0 ? (
            data.map((item, index) => (
              <li
                key={index}
                className="flex justify-between items-center text-sm gap-2"
              >
                <span className="flex items-center gap-2 text-foreground/90 truncate pr-2">
                  {renderItemIcon?.(item.name)}
                  <span className="truncate">{item.name}</span>
                </span>
                <Badge
                  variant="secondary"
                  className="bg-muted text-foreground font-medium tabular-nums flex-shrink-0"
                >
                  {item.count.toLocaleString()}
                </Badge>
              </li>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">ไม่มีข้อมูล</p>
          )}
        </ul>
      )}
    </CardContent>
  </Card>
);

// --- MAIN PAGE COMPONENT ---
export default function ReportPage() {
  // Filter state (default startDate = 2023-01-01 per PDF page 4)
  const [rawData, setRawData] = useState<RawDataEntry[]>([]);
  const [loading, setLoading] = useState({ table: true, dashboard: true });
  const [startDate, setStartDate] = useState<Date | undefined>(() =>
    getGuidelineStartDate(),
  );
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedDiagcode, setSelectedDiagcode] = useState("");
  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [provinces, setProvinces] = useState<ProvinceOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [groups, setGroups] = useState<{ name: string }[]>([]);
  const [diagcodes, setDiagcodes] = useState<DiagcodeOption[]>([]);
  const [selectedHosps, setSelectedHosps] = useState<HospitalOption[]>([]);
  const [openHospitalPopover, setOpenHospitalPopover] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState(0);

  // Dashboard state
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [trendsData, setTrendsData] = useState<TrendData[]>([]);
  const [weeklyByHospital, setWeeklyByHospital] =
    useState<MultiSeriesTrendData | null>(null);
  const [weeklyByGroup, setWeeklyByGroup] =
    useState<MultiSeriesTrendData | null>(null);
  const [hospitalSummary, setHospitalSummary] = useState<HospitalSummaryRow[]>(
    [],
  );
  const [icd10Summary, setIcd10Summary] = useState<PdfIcd10SummaryRow[]>([]);
  const [top5Data, setTop5Data] = useState<Top5Response>({
    topProvinces: [],
    topHospitals: [],
    topGroups: [],
  });
  const [trendsView, setTrendsView] = useState<"daily" | "weekly" | "monthly">(
    "weekly",
  );
  const [showAllIcd10, setShowAllIcd10] = useState(false);
  const [selectedHospitalDetail, setSelectedHospitalDetail] =
    useState<HospitalSummaryRow | null>(null);
  const [selectedIcd10Detail, setSelectedIcd10Detail] =
    useState<PdfIcd10SummaryRow | null>(null);
  const [showAllHospitalIcd10, setShowAllHospitalIcd10] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
  const pageOptions = useMemo(
    () => Array.from({ length: totalPages }, (_, i) => i + 1),
    [totalPages],
  );

  const availableHospitals = useMemo(
    () =>
      hospitals.filter((h) => {
        if (selectedProvince && h.province !== selectedProvince) return false;
        if (selectedDistrict && h.district !== selectedDistrict) return false;
        return true;
      }),
    [hospitals, selectedProvince, selectedDistrict],
  );

  const availableDistricts = useMemo(() => {
    const filtered = selectedProvince
      ? districts.filter((d) => d.province === selectedProvince)
      : districts;
    const seen = new Set<string>();
    return filtered.filter((d) => {
      if (seen.has(d.name)) return false;
      seen.add(d.name);
      return true;
    });
  }, [districts, selectedProvince]);

  const availableDiagcodes = useMemo(
    () =>
      selectedGroup
        ? diagcodes.filter((d) => d.group === selectedGroup)
        : diagcodes,
    [diagcodes, selectedGroup],
  );

  const isGuidelineStartDate = useMemo(
    () =>
      Boolean(
        startDate &&
        format(startDate, "yyyy-MM-dd") === SURVEILLANCE_DEFAULT_START_DATE,
      ),
    [startDate],
  );

  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    if (startDate) params.append("startDate", format(startDate, "yyyy-MM-dd"));
    if (endDate) params.append("endDate", format(endDate, "yyyy-MM-dd"));
    if (selectedProvince) params.append("province", selectedProvince);
    if (selectedDistrict) params.append("district", selectedDistrict);
    if (selectedGroup) params.append("group", selectedGroup);
    if (selectedDiagcode) params.append("diagcode", selectedDiagcode);
    selectedHosps.forEach((h) => params.append("hospitalIds", h.id));
    return params;
  }, [
    startDate,
    endDate,
    selectedProvince,
    selectedDistrict,
    selectedGroup,
    selectedDiagcode,
    selectedHosps,
  ]);

  const fetchData = useCallback(
    async (page: number, params: URLSearchParams) => {
      setLoading((prev) => ({ ...prev, table: true }));
      try {
        const newParams = new URLSearchParams(params);
        newParams.append("page", page.toString());
        newParams.append("limit", itemsPerPage.toString());
        const res = await axios.get<{
          data: RawDataEntry[];
          totalCount: number;
        }>(`/api/raw-data?${newParams.toString()}`);
        setRawData(res.data.data);
        setTotalCount(res.data.totalCount);
      } catch (err) {
        console.error("Failed to fetch raw data:", err);
      } finally {
        setLoading((prev) => ({ ...prev, table: false }));
      }
    },
    [itemsPerPage],
  );

  const fetchDashboardData = useCallback(
    async (params: URLSearchParams) => {
      setLoading((prev) => ({ ...prev, dashboard: true }));
      try {
        const trendParams = new URLSearchParams(params);
        trendParams.append("view", trendsView);

        const hospitalTrendParams = new URLSearchParams(params);
        hospitalTrendParams.append("view", "weekly");
        hospitalTrendParams.append("groupBy", "hospital");

        const groupTrendParams = new URLSearchParams(params);
        groupTrendParams.append("view", "weekly");
        groupTrendParams.append("groupBy", "group");

        const [
          metricsRes,
          trendsRes,
          hospTrendsRes,
          groupTrendsRes,
          top5Res,
          summaryRes,
        ] = await Promise.all([
          axios.get<Metrics>(`/api/metrics?${params.toString()}`),
          axios.get<TrendData[]>(`/api/trends?${trendParams.toString()}`),
          axios.get<MultiSeriesTrendData>(
            `/api/trends?${hospitalTrendParams.toString()}`,
          ),
          axios.get<MultiSeriesTrendData>(
            `/api/trends?${groupTrendParams.toString()}`,
          ),
          axios.get<Top5Response>(`/api/top5?${params.toString()}`),
          axios.get<SurveillanceSummaryResponse>(
            `/api/surveillance-summary?${params.toString()}`,
          ),
        ]);
        setMetrics(metricsRes.data);
        setTrendsData(trendsRes.data);
        setWeeklyByHospital(hospTrendsRes.data);
        setWeeklyByGroup(groupTrendsRes.data);
        setTop5Data(top5Res.data);
        setHospitalSummary(summaryRes.data.hospitals);
        setIcd10Summary(summaryRes.data.icd10Summary);
      } catch (err) {
        console.error("Failed to fetch dashboard data:", err);
      } finally {
        setLoading((prev) => ({ ...prev, dashboard: false }));
      }
    },
    [trendsView],
  );

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const res = await axios.get<FilterData>("/api/filters");
        setHospitals(res.data.hospitals);
        setProvinces(res.data.provinces);
        setDistricts(res.data.districts);
        setGroups(res.data.groups);
        setDiagcodes(res.data.diagcodes);
      } catch (err) {
        console.error("Failed to load filter data:", err);
      }
    };
    loadFilters();
  }, []);

  const prevFilterKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const params = buildParams();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetchDashboardData sets loading synchronously before its first await
    fetchDashboardData(params);
  }, [buildParams, fetchDashboardData]);

  useEffect(() => {
    const params = buildParams();
    const filterKey = params.toString();
    if (
      prevFilterKeyRef.current !== null &&
      prevFilterKeyRef.current !== filterKey
    ) {
      prevFilterKeyRef.current = filterKey;
      if (currentPage !== 1) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to page 1 when filters change; subsequent render triggers fetchData for page 1
        setCurrentPage(1);
        return;
      }
    }
    prevFilterKeyRef.current = filterKey;
    fetchData(currentPage, params);
  }, [buildParams, currentPage, fetchData]);

  const exportTable = (
    rows: Record<string, string | number>[],
    columns: string[],
    baseFilename: string,
    exportFormat: "csv" | "xlsx",
    sheetName: string,
  ) => {
    if (exportFormat === "xlsx") {
      downloadXlsx(rows, columns, `${baseFilename}.xlsx`, sheetName);
    } else {
      downloadCsv(rows, columns, `${baseFilename}.csv`);
    }
  };

  const handleExport = async (exportFormat: "csv" | "xlsx" = "csv") => {
    try {
      const params = buildParams();
      params.append("export", "true");
      const res = await axios.get<{ data: RawDataEntry[] }>(
        `/api/raw-data?${params.toString()}`,
      );

      exportTable(
        res.data.data.map((row) => {
          const matched = matchPdfIcd10Item(row.diagcode);
          return {
            date_serv: row.date_serv,
            hospcode: row.hospcode,
            hosname: row.hosname || "",
            provname: row.provname || "",
            dist_name_th: row.dist_name_th || "",
            diagcode: row.diagcode,
            "รหัส ICD-10 (แนวทาง)": matched?.icd10Label || "",
            "คำอธิบาย ICD-10": matched?.name || "",
            groupname: row.groupname || "",
            total_count: Number(row.total_count) || 0,
          };
        }),
        [
          "date_serv",
          "hospcode",
          "hosname",
          "provname",
          "dist_name_th",
          "diagcode",
          "รหัส ICD-10 (แนวทาง)",
          "คำอธิบาย ICD-10",
          "groupname",
          "total_count",
        ],
        `maekok-raw-data_${format(new Date(), "yyyy-MM-dd")}`,
        exportFormat,
        "RawData",
      );
    } catch (err) {
      console.error("Failed to export data:", err);
    }
  };

  const handleExportHospitals = (exportFormat: "csv" | "xlsx" = "csv") => {
    if (hospitalSummary.length === 0) return;
    const rows = hospitalSummary.map((h) => {
      const topIcd = [...h.byIcd10]
        .filter((i) => i.totalCases > 0)
        .sort((a, b) => b.totalCases - a.totalCases)[0];
      return {
        ลำดับ: h.order,
        จังหวัด: h.provname,
        อำเภอ: h.district,
        โรงพยาบาล: h.name,
        รหัสสถานพยาบาล: h.hospcode,
        จำนวนผู้ป่วย: h.totalCases,
        กลุ่มอาการที่พบสูงสุด: h.byGroup[0]?.groupname || "-",
        "รหัส ICD-10 ที่พบสูงสุด": topIcd?.icd10Label || "-",
        "คำอธิบาย ICD-10 ที่พบสูงสุด": topIcd?.name || "-",
      };
    });
    exportTable(
      rows,
      [
        "ลำดับ",
        "จังหวัด",
        "อำเภอ",
        "โรงพยาบาล",
        "รหัสสถานพยาบาล",
        "จำนวนผู้ป่วย",
        "กลุ่มอาการที่พบสูงสุด",
        "รหัส ICD-10 ที่พบสูงสุด",
        "คำอธิบาย ICD-10 ที่พบสูงสุด",
      ],
      `maekok-hospitals-summary_${format(new Date(), "yyyy-MM-dd")}`,
      exportFormat,
      "Hospitals",
    );
  };

  const handleExportHospitalDetail = (
    hospital: HospitalSummaryRow,
    exportFormat: "csv" | "xlsx" = "csv",
  ) => {
    const rows = hospital.byIcd10.map((item) => ({
      รหัสสถานพยาบาล: hospital.hospcode,
      โรงพยาบาล: hospital.name,
      จังหวัด: hospital.provname,
      อำเภอ: hospital.district,
      ลำดับ: item.order,
      "หมวดอาการ/โรค": item.category,
      "คำอธิบาย ICD-10 (อาการ/โรค)": item.name,
      "รหัส ICD-10 (แนวทาง)": item.icd10Label,
      "รหัสที่พบใน DB": item.matchedCodes.join(", "),
      จำนวนผู้ป่วย: item.totalCases,
    }));
    exportTable(
      rows,
      [
        "รหัสสถานพยาบาล",
        "โรงพยาบาล",
        "จังหวัด",
        "อำเภอ",
        "ลำดับ",
        "หมวดอาการ/โรค",
        "คำอธิบาย ICD-10 (อาการ/โรค)",
        "รหัส ICD-10 (แนวทาง)",
        "รหัสที่พบใน DB",
        "จำนวนผู้ป่วย",
      ],
      `maekok-hospital-${hospital.hospcode}_${format(new Date(), "yyyy-MM-dd")}`,
      exportFormat,
      `Hosp_${hospital.hospcode}`,
    );
  };

  const handleExportIcd10 = (exportFormat: "csv" | "xlsx" = "csv") => {
    if (icd10Summary.length === 0) return;
    const hospitalCols = hospitalSummary.map(
      (h) => `${h.name} (${h.hospcode})`,
    );
    const rows = icd10Summary.map((item) => {
      const base: Record<string, string | number> = {
        ลำดับ: item.order,
        "หมวดอาการ/โรค": item.category,
        "คำอธิบาย ICD-10 (อาการ/โรค)": item.name,
        "รหัส ICD-10 (แนวทาง)": item.icd10Label,
        "รหัสที่พบใน DB": item.matchedCodes.join(", "),
        จำนวนผู้ป่วยรวม: item.totalCases,
      };
      item.byHospital.forEach((bh) => {
        base[`${bh.name} (${bh.hospcode})`] = bh.totalCases;
      });
      return base;
    });
    exportTable(
      rows,
      [
        "ลำดับ",
        "หมวดอาการ/โรค",
        "คำอธิบาย ICD-10 (อาการ/โรค)",
        "รหัส ICD-10 (แนวทาง)",
        "รหัสที่พบใน DB",
        "จำนวนผู้ป่วยรวม",
        ...hospitalCols,
      ],
      `maekok-icd10-31-summary_${format(new Date(), "yyyy-MM-dd")}`,
      exportFormat,
      "ICD10_31",
    );
  };

  const handleExportIcd10Detail = (
    item: PdfIcd10SummaryRow,
    exportFormat: "csv" | "xlsx" = "csv",
  ) => {
    const rows = item.byHospital.map((bh, idx) => ({
      ลำดับ: idx + 1,
      รหัสสถานพยาบาล: bh.hospcode,
      โรงพยาบาล: bh.name,
      จังหวัด: bh.provname,
      อำเภอ: bh.district,
      "คำอธิบาย ICD-10 (อาการ/โรค)": item.name,
      "รหัส ICD-10 (แนวทาง)": item.icd10Label,
      "รหัสที่พบใน DB": bh.matchedCodes.join(", "),
      จำนวนผู้ป่วย: bh.totalCases,
    }));
    exportTable(
      rows,
      [
        "ลำดับ",
        "รหัสสถานพยาบาล",
        "โรงพยาบาล",
        "จังหวัด",
        "อำเภอ",
        "คำอธิบาย ICD-10 (อาการ/โรค)",
        "รหัส ICD-10 (แนวทาง)",
        "รหัสที่พบใน DB",
        "จำนวนผู้ป่วย",
      ],
      `maekok-icd10-${item.order}-by-hospital_${format(new Date(), "yyyy-MM-dd")}`,
      exportFormat,
      `ICD10_${item.order}`,
    );
  };

  const handleStartDateSelect = (date: Date | undefined) => {
    setStartDate(date);
    if (!date || (endDate && endDate < date)) {
      setEndDate(undefined);
    }
  };

  const handleProvinceChange = (value: string) => {
    const nextProvince = value === "all" ? "" : value;
    setSelectedProvince(nextProvince);
    setSelectedDistrict("");
    if (nextProvince) {
      setSelectedHosps((prev) =>
        prev.filter((h) => h.province === nextProvince),
      );
    }
  };

  const handleDistrictChange = (value: string) => {
    const nextDistrict = value === "all" ? "" : value;
    setSelectedDistrict(nextDistrict);
    if (nextDistrict) {
      setSelectedHosps((prev) =>
        prev.filter((h) => h.district === nextDistrict),
      );
    }
  };

  const handleGroupChange = (value: string) => {
    const nextGroup = value === "all" ? "" : value;
    setSelectedGroup(nextGroup);
    if (nextGroup) {
      const matchingCodes = new Set(
        diagcodes.filter((d) => d.group === nextGroup).map((d) => d.code),
      );
      if (selectedDiagcode && !matchingCodes.has(selectedDiagcode)) {
        setSelectedDiagcode("");
      }
    }
  };

  const clearFilters = () => {
    setStartDate(getGuidelineStartDate());
    setEndDate(undefined);
    setSelectedProvince("");
    setSelectedDistrict("");
    setSelectedGroup("");
    setSelectedDiagcode("");
    setSelectedHosps([]);
  };

  const visibleIcd10Rows = useMemo(
    () =>
      showAllIcd10
        ? icd10Summary
        : icd10Summary.filter((r) => r.totalCases > 0),
    [icd10Summary, showAllIcd10],
  );

  const reportedIcd10Count = useMemo(
    () => icd10Summary.filter((r) => r.totalCases > 0).length,
    [icd10Summary],
  );

  const selectedProvinceName = useMemo(
    () => provinces.find((p) => p.id === selectedProvince)?.name || selectedProvince,
    [provinces, selectedProvince],
  );

  const activeFilters: {
    key: string;
    label: string;
    value: string;
    onRemove: () => void;
  }[] = [];

  if (startDate) {
    activeFilters.push({
      key: "startDate",
      label: "ตั้งแต่",
      value: format(startDate, "dd MMM yyyy", { locale: th }),
      onRemove: () => handleStartDateSelect(undefined),
    });
  }
  if (endDate) {
    activeFilters.push({
      key: "endDate",
      label: "ถึง",
      value: format(endDate, "dd MMM yyyy", { locale: th }),
      onRemove: () => setEndDate(undefined),
    });
  }
  if (selectedProvince) {
    activeFilters.push({
      key: "province",
      label: "จังหวัด",
      value: selectedProvinceName,
      onRemove: () => handleProvinceChange("all"),
    });
  }
  if (selectedDistrict) {
    activeFilters.push({
      key: "district",
      label: "อำเภอ",
      value: selectedDistrict,
      onRemove: () => handleDistrictChange("all"),
    });
  }
  if (selectedGroup) {
    activeFilters.push({
      key: "group",
      label: "กลุ่มอาการ",
      value: selectedGroup,
      onRemove: () => handleGroupChange("all"),
    });
  }
  if (selectedDiagcode) {
    const diagDesc = getIcd10Description(selectedDiagcode);
    activeFilters.push({
      key: "diagcode",
      label: "รหัส ICD-10",
      value: diagDesc ? `${selectedDiagcode} — ${diagDesc}` : selectedDiagcode,
      onRemove: () => setSelectedDiagcode(""),
    });
  }
  selectedHosps.forEach((hosp) => {
    activeFilters.push({
      key: `hosp-${hosp.id}`,
      label: "โรงพยาบาล",
      value: `${hosp.name} (${hosp.id})`,
      onRemove: () =>
        setSelectedHosps((prev) => prev.filter((h) => h.id !== hosp.id)),
    });
  });

  const handleOnePageExport = (exportFormat: "pdf" | "png" | "jpeg") => {
    const trendsViewLabel =
      trendsView === "daily"
        ? "รายวัน"
        : trendsView === "weekly"
          ? "รายสัปดาห์"
          : "รายเดือน";

    const filterSummary =
      activeFilters.length > 0
        ? activeFilters.map((f) => `${f.label}: ${f.value}`).join(" | ")
        : "ข้อมูลทั้งหมดทุกปี (ไม่ได้เลือกตัวกรอง)";

    const payload: OnePageExportPayload = {
      title: "รายงานสรุปการเฝ้าระวังการเจ็บป่วยกรณีปนเปื้อนสารหนู",
      subtitle: `เขตสุขภาพที่ 1 • สถานพยาบาลเฝ้าระวัง ${SURVEILLANCE_HOSPITAL_COUNT} แห่ง (${SURVEILLANCE_PROVINCES.map(
        (p) => `${p.name} ${p.hospitalCount}`,
      ).join(", ")}) • รหัส ICD-10 เฝ้าระวัง ${PDF_ICD10_ITEMS.length} รายการ`,
      generatedAt: format(new Date(), "dd MMM yyyy HH:mm", { locale: th }),
      filterSummary,
      trendsViewLabel,
      totalTargetHospitals: SURVEILLANCE_HOSPITAL_COUNT,
      metrics: {
        totalCases: metrics?.totalCases ?? 0,
        hospitalCount: metrics?.hospitalCount ?? 0,
        topProvince: metrics?.topProvince ?? "N/A",
        topGroup: metrics?.topGroup ?? "N/A",
      },
      top5: {
        topProvinces: top5Data.topProvinces,
        topHospitals: top5Data.topHospitals,
        topGroups: top5Data.topGroups,
      },
      hospitals: hospitalSummary.map((h) => ({
        hospcode: h.hospcode,
        name: h.name,
        district: h.district,
        provname: h.provname,
        totalCases: h.totalCases,
      })),
      icd10Items: icd10Summary.map((item) => ({
        order: item.order,
        icd10Label: item.icd10Label,
        name: item.name,
        category: item.category,
        totalCases: item.totalCases,
      })),
    };

    if (exportFormat === "pdf") {
      exportOnePagePdf(payload);
    } else {
      exportOnePageImage(payload, exportFormat);
    }
  };

  return (
    <main className="p-4 md:p-6 lg:p-8 bg-background min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Section: Guideline Banner */}
        <div className="bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200/70 dark:border-sky-800/50 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-foreground">
          <div className="flex items-center gap-2.5">
            <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0" />
            <span className="text-foreground/90">
              <strong className="text-foreground">
                แนวทางเฝ้าระวังกรณีปนเปื้อนสารหนู:
              </strong>{" "}
              สถานพยาบาลเฝ้าระวัง {SURVEILLANCE_HOSPITAL_COUNT} แห่ง (
              {SURVEILLANCE_PROVINCES.map(
                (p) => `${p.name} ${p.hospitalCount}`,
              ).join(", ")}
              ) • รหัส ICD-10 เฝ้าระวัง {PDF_ICD10_ITEMS.length} รายการ • *
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={isGuidelineStartDate ? "default" : "outline"}
              onClick={() => handleStartDateSelect(getGuidelineStartDate())}
            >
              ตั้งแต่ 1 ม.ค. 2566 *
            </Button>
            <Button
              size="sm"
              variant={!startDate ? "default" : "outline"}
              onClick={() => handleStartDateSelect(undefined)}
            >
              ดูข้อมูลทุกปี
            </Button>
            <div className="h-5 w-px bg-sky-300/70 dark:bg-sky-700/70 mx-0.5 hidden sm:block" />
            <div className="inline-flex items-center gap-1 rounded-lg bg-background/80 border border-border/80 px-2 py-1">
              <span className="text-xs font-medium text-muted-foreground mr-1">
                One-Page A4:
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading.dashboard}
                onClick={() => handleOnePageExport("pdf")}
                className="h-7 px-2 text-xs gap-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading.dashboard}
                onClick={() => handleOnePageExport("png")}
                className="h-7 px-2 text-xs gap-1 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50"
              >
                <ImageDown className="h-3.5 w-3.5" />
                PNG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading.dashboard}
                onClick={() => handleOnePageExport("jpeg")}
                className="h-7 px-2 text-xs gap-1 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
              >
                <ImageDown className="h-3.5 w-3.5" />
                JPG
              </Button>
            </div>
          </div>
        </div>

        {/* Section: Key Metrics */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="ผู้ป่วยสะสมทั้งหมด"
            value={metrics?.totalCases ?? 0}
            subtitle={
              startDate
                ? `ตั้งแต่ ${format(startDate, "dd MMM yyyy", { locale: th })}`
                : "ข้อมูลทั้งหมดทุกปี"
            }
            icon={<Users className="h-4 w-4" />}
            loading={loading.dashboard}
          />
          <MetricCard
            title="จำนวน รพ. ที่รายงาน"
            value={metrics?.hospitalCount ?? 0}
            subtitle={`จากเป้าหมายเฝ้าระวัง ${SURVEILLANCE_HOSPITAL_COUNT} แห่ง`}
            icon={<Hospital className="h-4 w-4" />}
            loading={loading.dashboard}
          />
          <MetricCard
            title="จังหวัดที่พบสูงสุด"
            value={metrics?.topProvince ?? "N/A"}
            icon={<BarChart className="h-4 w-4" />}
            loading={loading.dashboard}
          />
          <MetricCard
            title="กลุ่มอาการที่พบสูงสุด"
            value={metrics?.topGroup ?? "N/A"}
            icon={<Activity className="h-4 w-4" />}
            loading={loading.dashboard}
          />
        </div>

        {/* Section: Filters */}
        <Card className="border border-border/80 bg-card shadow-sm overflow-hidden py-0 gap-0">
          <CardHeader className="bg-gradient-to-r from-blue-800 to-blue-600 dark:from-slate-900 dark:to-slate-800/90 dark:border-b dark:border-slate-800 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="text-white text-base font-semibold flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  <span>ตัวกรองข้อมูล</span>
                </CardTitle>
                <CardDescription className="text-blue-100 dark:text-slate-400">
                  กรองข้อมูลตามช่วงเวลา จังหวัด อำเภอ โรงพยาบาล กลุ่มอาการ
                  และรหัส ICD-10
                </CardDescription>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={clearFilters}
                disabled={loading.table}
                className="shadow-xs"
              >
                <X className="w-4 h-4 mr-1.5" /> ล้างตัวกรอง
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-5 pb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="start-date"
                  className="text-foreground/80 text-xs font-medium"
                >
                  ช่วงเวลาเริ่มต้น
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="start-date"
                      variant="outline"
                      className="w-full justify-start text-left font-normal border-input bg-background hover:bg-accent/50 text-foreground"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {startDate ? (
                        format(startDate, "PPP", { locale: th })
                      ) : (
                        <span className="text-muted-foreground">
                          เลือกวันที่ (ทั้งหมด)
                        </span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border shadow-lg">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      defaultMonth={startDate}
                      onSelect={handleStartDateSelect}
                      autoFocus
                      locale={th}
                      className="border-0"
                    />
                    <div className="flex items-center justify-between gap-1.5 border-t border-border/60 px-3 py-2 bg-muted/30">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          handleStartDateSelect(getGuidelineStartDate())
                        }
                      >
                        1 ม.ค. 2566
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          handleStartDateSelect(
                            new Date(new Date().getFullYear(), 0, 1),
                          )
                        }
                      >
                        ต้นปีนี้
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground"
                        onClick={() => handleStartDateSelect(undefined)}
                      >
                        ล้างวันที่
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="end-date"
                  className="text-foreground/80 text-xs font-medium"
                >
                  ช่วงเวลาสิ้นสุด
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="end-date"
                      variant="outline"
                      className="w-full justify-start text-left font-normal border-input bg-background hover:bg-accent/50 text-foreground"
                      disabled={!startDate}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {endDate ? (
                        format(endDate, "PPP", { locale: th })
                      ) : (
                        <span className="text-muted-foreground">
                          เลือกวันที่
                        </span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border shadow-lg">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      defaultMonth={endDate ?? startDate}
                      onSelect={setEndDate}
                      autoFocus
                      locale={th}
                      disabled={startDate ? { before: startDate } : undefined}
                      className="border-0"
                    />
                    <div className="flex items-center justify-between gap-1.5 border-t border-border/60 px-3 py-2 bg-muted/30">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => setEndDate(new Date())}
                      >
                        วันนี้
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground"
                        onClick={() => setEndDate(undefined)}
                      >
                        ล้างวันที่
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="province"
                  className="text-foreground/80 text-xs font-medium"
                >
                  จังหวัด
                </Label>
                <Select
                  value={selectedProvince || "all"}
                  onValueChange={handleProvinceChange}
                  disabled={provinces.length === 0}
                >
                  <SelectTrigger className="border-input bg-background hover:bg-accent/50 text-foreground">
                    <SelectValue placeholder="เลือกจังหวัด..." />
                  </SelectTrigger>
                  <SelectContent className="border-border shadow-lg">
                    <SelectItem value="all">ทั้งหมด</SelectItem>
                    {provinces.map((prov) => (
                      <SelectItem key={prov.id} value={prov.id}>
                        {prov.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="district"
                  className="text-foreground/80 text-xs font-medium"
                >
                  อำเภอ
                </Label>
                <Select
                  value={selectedDistrict || "all"}
                  onValueChange={handleDistrictChange}
                  disabled={availableDistricts.length === 0}
                >
                  <SelectTrigger className="border-input bg-background hover:bg-accent/50 text-foreground">
                    <SelectValue placeholder="เลือกอำเภอ..." />
                  </SelectTrigger>
                  <SelectContent className="border-border shadow-lg">
                    <SelectItem value="all">ทั้งหมด</SelectItem>
                    {availableDistricts.map((d) => (
                      <SelectItem key={d.name} value={d.name}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="group"
                  className="text-foreground/80 text-xs font-medium"
                >
                  กลุ่มอาการ
                </Label>
                <Select
                  value={selectedGroup || "all"}
                  onValueChange={handleGroupChange}
                  disabled={groups.length === 0}
                >
                  <SelectTrigger className="border-input bg-background hover:bg-accent/50 text-foreground">
                    <SelectValue placeholder="เลือกกลุ่มอาการ..." />
                  </SelectTrigger>
                  <SelectContent className="border-border shadow-lg">
                    <SelectItem value="all">ทั้งหมด</SelectItem>
                    {groups.map((group) => (
                      <SelectItem key={group.name} value={group.name}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="diagcode"
                  className="text-foreground/80 text-xs font-medium"
                >
                  รหัสวินิจฉัยโรค (ICD-10)
                </Label>
                <Select
                  value={selectedDiagcode || "all"}
                  onValueChange={(value) =>
                    setSelectedDiagcode(value === "all" ? "" : value)
                  }
                  disabled={availableDiagcodes.length === 0}
                >
                  <SelectTrigger className="border-input bg-background hover:bg-accent/50 text-foreground">
                    <SelectValue placeholder="เลือกรหัสโรค..." />
                  </SelectTrigger>
                  <SelectContent className="border-border shadow-lg max-h-[300px]">
                    <SelectItem value="all">ทั้งหมด</SelectItem>
                    {availableDiagcodes.map((d) => {
                      const desc = getIcd10Description(d.code);
                      return (
                        <SelectItem key={d.code} value={d.code}>
                          {desc ? `${d.code} — ${desc}` : d.code}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label
                  htmlFor="hospital-search"
                  className="text-foreground/80 text-xs font-medium"
                >
                  ค้นหาโรงพยาบาล ({SURVEILLANCE_HOSPITAL_COUNT} แห่งเฝ้าระวัง)
                </Label>
                <Popover
                  open={openHospitalPopover}
                  onOpenChange={setOpenHospitalPopover}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openHospitalPopover}
                      className="w-full justify-between border-input bg-background hover:bg-accent/50 text-foreground font-normal"
                      disabled={availableHospitals.length === 0}
                    >
                      {selectedHosps.length > 0 ? (
                        `เลือกแล้ว ${selectedHosps.length} แห่ง`
                      ) : (
                        <span className="text-muted-foreground">
                          เลือกโรงพยาบาล...
                        </span>
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-border shadow-lg">
                    <Command className="bg-popover">
                      <CommandInput
                        placeholder="ค้นหาโรงพยาบาล..."
                        className="border-border"
                      />
                      <CommandList className="max-h-[300px] overflow-y-auto">
                        <CommandEmpty className="text-muted-foreground py-4 text-center text-sm">
                          ไม่พบโรงพยาบาล
                        </CommandEmpty>
                        <CommandGroup className="bg-popover">
                          {availableHospitals.map((h) => {
                            const provinceName = provinces.find(
                              (p) => p.id === h.province,
                            )?.name;
                            const isSelected = selectedHosps.some(
                              (sh) => sh.id === h.id,
                            );
                            return (
                              <CommandItem
                                key={h.id}
                                value={`${h.id} ${h.name}`}
                                onSelect={() => {
                                  setSelectedHosps((prev) =>
                                    prev.some((sh) => sh.id === h.id)
                                      ? prev.filter((x) => x.id !== h.id)
                                      : [...prev, h],
                                  );
                                }}
                                className="cursor-pointer"
                              >
                                <div className="flex items-center gap-2 w-full">
                                  <div
                                    className={`w-4 h-4 flex items-center justify-center rounded border mr-1 ${
                                      isSelected
                                        ? "bg-primary border-primary text-primary-foreground"
                                        : "border-input"
                                    }`}
                                  >
                                    {isSelected && (
                                      <Check className="w-3 h-3" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 font-medium text-foreground truncate">
                                      <HospitalColorDot hospcode={h.id} />
                                      <span className="truncate">{h.name}</span>
                                    </div>
                                    <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                                      <span>รหัส: {h.id}</span>
                                      <span className="truncate">
                                        {h.district ? `อ.${h.district} ` : ""}
                                        {provinceName
                                          ? `จ.${provinceName}`
                                          : ""}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-border/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground mr-1">
                  ตัวกรองที่ใช้งานอยู่
                  {activeFilters.length > 0
                    ? ` (${activeFilters.length} รายการ):`
                    : ":"}
                </span>
                {activeFilters.length > 0 ? (
                  activeFilters.map((filter) => (
                    <Badge
                      key={filter.key}
                      variant="secondary"
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-100 border border-sky-200/80 dark:border-sky-800/70"
                    >
                      <span className="text-sky-700 dark:text-sky-300 font-medium">
                        {filter.label}:
                      </span>
                      <span className="truncate max-w-xs">{filter.value}</span>
                      <button
                        type="button"
                        onClick={filter.onRemove}
                        aria-label={`ลบตัวกรอง ${filter.label}`}
                        className="ml-0.5 text-sky-700 dark:text-sky-300 hover:text-foreground rounded-full p-0.5 hover:bg-sky-200/60 dark:hover:bg-sky-800/60 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">
                    แสดงข้อมูลทั้งหมดทุกปี (ไม่ได้เลือกตัวกรอง)
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section: Overall Trends Chart */}
        <Card className="border border-border/80 bg-card shadow-xs">
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <CardTitle className="text-foreground text-base font-semibold">
                  แนวโน้มผู้ป่วยรวมตามช่วงเวลา
                </CardTitle>
                <CardDescription className="text-muted-foreground mt-1">
                  กราฟเส้นแสดงจำนวนผู้ป่วยรวม
                  {trendsView === "daily"
                    ? "รายวัน"
                    : trendsView === "weekly"
                      ? "รายสัปดาห์"
                      : "รายเดือน"}
                </CardDescription>
              </div>
              <div className="inline-flex items-center rounded-lg bg-muted p-1 gap-1">
                <Button
                  size="sm"
                  variant={trendsView === "daily" ? "default" : "ghost"}
                  onClick={() => setTrendsView("daily")}
                  className="h-7 px-3 text-xs"
                >
                  รายวัน
                </Button>
                <Button
                  size="sm"
                  variant={trendsView === "weekly" ? "default" : "ghost"}
                  onClick={() => setTrendsView("weekly")}
                  className="h-7 px-3 text-xs"
                >
                  รายสัปดาห์
                </Button>
                <Button
                  size="sm"
                  variant={trendsView === "monthly" ? "default" : "ghost"}
                  onClick={() => setTrendsView("monthly")}
                  className="h-7 px-3 text-xs"
                >
                  รายเดือน
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="h-[380px] pt-4">
            <TrendsChart
              chartId="overall"
              data={trendsData}
              loading={loading.dashboard}
              exportFilename={`maekok-overall-trends-${trendsView}`}
              exportTitle={`แนวโน้มผู้ป่วยรวมตามช่วงเวลา (${
                trendsView === "daily"
                  ? "รายวัน"
                  : trendsView === "weekly"
                    ? "รายสัปดาห์"
                    : "รายเดือน"
              })`}
            />
          </CardContent>
        </Card>

        {/* Section: Weekly Breakdown Charts (PDF Page 4 Requirement #3) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border border-border/80 bg-card shadow-xs">
            <CardHeader className="border-b border-border/60 pb-4">
              <CardTitle className="text-foreground text-base font-semibold">
                แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายโรงพยาบาล
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                รวมข้อมูลเป็นรายสัปดาห์ แยกตามสถานพยาบาลเฝ้าระวังทั้ง{" "}
                {SURVEILLANCE_HOSPITAL_COUNT} แห่ง
                (คลิกชื่อ รพ. บนกราฟเพื่อเปิด/ปิดเส้น)
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[400px] pt-3">
              <TrendsChart
                chartId="hospital"
                multiSeries={weeklyByHospital}
                colorMap={HOSPITAL_COLOR_MAP}
                loading={loading.dashboard}
                exportFilename="maekok-weekly-by-hospital"
                exportTitle="แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายโรงพยาบาล"
              />
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card shadow-xs">
            <CardHeader className="border-b border-border/60 pb-4">
              <CardTitle className="text-foreground text-base font-semibold">
                แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายกลุ่มโรค
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                รวมข้อมูลเป็นรายสัปดาห์ แยกตามกลุ่มอาการและรหัสโรคที่เฝ้าระวัง
                (คลิกชื่อกลุ่มเพื่อเปิด/ปิดเส้น)
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[400px] pt-3">
              <TrendsChart
                chartId="group"
                multiSeries={weeklyByGroup}
                colorMap={DISEASE_GROUP_COLOR_MAP}
                loading={loading.dashboard}
                exportFilename="maekok-weekly-by-group"
                exportTitle="แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายกลุ่มโรค"
              />
            </CardContent>
          </Card>
        </div>

        {/* Section: Top 5 Rankings */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Top5List
            title="จังหวัดที่พบผู้ป่วยสูงสุด"
            data={top5Data.topProvinces}
            icon={<MapPin className="h-4 w-4" />}
            loading={loading.dashboard}
          />
          <Top5List
            title="โรงพยาบาลที่พบผู้ป่วยสูงสุด"
            data={top5Data.topHospitals}
            icon={<Building className="h-4 w-4" />}
            loading={loading.dashboard}
            renderItemIcon={(name) => {
              const matched = hospitals.find((h) => h.name === name);
              return matched ? (
                <HospitalColorDot hospcode={matched.id} />
              ) : null;
            }}
          />
          <Top5List
            title="กลุ่มอาการที่พบสูงสุด"
            data={top5Data.topGroups}
            icon={<ListChecks className="h-4 w-4" />}
            loading={loading.dashboard}
            renderItemIcon={(name) => (
              <DiseaseColorIcon color={getDiseaseGroupColor(name)} />
            )}
          />
        </div>

        {/* Section: 9 Surveillance Hospitals Summary */}
        <Card className="border border-border/80 bg-card shadow-sm overflow-hidden py-0 gap-0">
          <CardHeader className="bg-gradient-to-r from-blue-800 to-blue-600 dark:from-slate-900 dark:to-slate-800/90 dark:border-b dark:border-slate-800 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-white text-base font-semibold flex items-center gap-2">
                  <Hospital className="w-4 h-4" />
                  <span>
                    {selectedProvince ||
                    selectedDistrict ||
                    selectedHosps.length > 0
                      ? `สถานพยาบาลที่เฝ้าระวังตามตัวกรอง (${hospitalSummary.length} แห่ง)`
                      : `สถานพยาบาลที่เฝ้าระวังทั้ง ${SURVEILLANCE_HOSPITAL_COUNT} แห่ง`}
                  </span>
                </CardTitle>
                <CardDescription className="text-blue-100 dark:text-slate-400 mt-1">
                  แสดงจำนวนผู้ป่วยรวมของโรงพยาบาลเฝ้าระวังใน
                  {SURVEILLANCE_PROVINCES.map(
                    (p) => `จังหวัด${p.name} (${p.hospitalCount} แห่ง)`,
                  ).join(", ")}{" "}
                  — คลิกแถวเพื่อดูรายละเอียดแยกตามอาการโรค
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportHospitals("csv")}
                  disabled={loading.dashboard || hospitalSummary.length === 0}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportHospitals("xlsx")}
                  disabled={loading.dashboard || hospitalSummary.length === 0}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                >
                  <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                  XLSX
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 pb-6">
            {loading.dashboard ? (
              <div className="space-y-2">
                {[...Array(SURVEILLANCE_HOSPITAL_COUNT)].map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-border/80 overflow-x-auto">
                <Table className="bg-card min-w-full">
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="text-muted-foreground font-medium w-16 text-center">
                        ลำดับ
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        จังหวัด
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        อำเภอ
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        โรงพยาบาล
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        รหัสสถานพยาบาล
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium text-right">
                        จำนวนผู้ป่วย
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium text-center">
                        รายละเอียด
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {hospitalSummary.length > 0 ? (
                      hospitalSummary.map((h, index) => (
                        <TableRow
                          key={h.hospcode}
                          onClick={() => {
                            setShowAllHospitalIcd10(false);
                            setSelectedHospitalDetail(h);
                          }}
                          className="hover:bg-muted/40 cursor-pointer transition-colors"
                        >
                          <TableCell className="text-center font-medium text-muted-foreground tabular-nums">
                            {index + 1}
                          </TableCell>
                          <TableCell>{h.provname}</TableCell>
                          <TableCell>{h.district}</TableCell>
                          <TableCell className="font-medium text-foreground">
                            <span className="inline-flex items-center gap-2">
                              <HospitalColorDot hospcode={h.hospcode} />
                              <span>{h.name}</span>
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-xs">
                              {h.hospcode}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground tabular-nums">
                            {h.totalCases.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-center">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowAllHospitalIcd10(false);
                                setSelectedHospitalDetail(h);
                              }}
                            >
                              <Eye className="w-3.5 h-3.5 mr-1.5" />
                              ดูรายละเอียด
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-20 text-center text-muted-foreground"
                        >
                          ไม่พบสถานพยาบาลตามตัวกรองที่เลือก
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section: PDF 31 ICD-10 Surveillance Summary (PDF Pages 1-2) */}
        <Card className="border border-border/80 bg-card shadow-sm overflow-hidden py-0 gap-0">
          <CardHeader className="bg-gradient-to-r from-blue-800 to-blue-600 dark:from-slate-900 dark:to-slate-800/90 dark:border-b dark:border-slate-800 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-white text-base font-semibold flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>สรุปตามตารางรหัส ICD-10 เฝ้าระวัง 31 รายการ</span>
                </CardTitle>
                <CardDescription className="text-blue-100 dark:text-slate-400 mt-1">
                  พบข้อมูลในฐานข้อมูล {reportedIcd10Count} จากทั้งหมด 31
                  รายการตามตัวกรองที่เลือก — คลิกแถวเพื่อดูจำนวนผู้ป่วยแยกตาม
                  รพ.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowAllIcd10((prev) => !prev)}
                  className="bg-white text-blue-900 hover:bg-blue-50 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {showAllIcd10
                    ? "แสดงเฉพาะรหัสที่พบข้อมูล"
                    : "แสดงครบทั้ง 31 รายการ"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportIcd10("csv")}
                  disabled={loading.dashboard || icd10Summary.length === 0}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportIcd10("xlsx")}
                  disabled={loading.dashboard || icd10Summary.length === 0}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                >
                  <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                  XLSX
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 pb-6">
            {loading.dashboard ? (
              <div className="space-y-2">
                {[...Array(SURVEILLANCE_HOSPITAL_COUNT)].map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-border/80 overflow-x-auto">
                <Table className="bg-card min-w-full">
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="text-muted-foreground font-medium w-16 text-center">
                        ลำดับ
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        หมวดอาการ/โรค
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        คำอธิบาย ICD-10 (อาการ/โรค)
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        รหัส ICD-10 (แนวทาง)
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium">
                        รหัสที่พบใน DB
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium text-right">
                        จำนวนผู้ป่วย
                      </TableHead>
                      <TableHead className="text-muted-foreground font-medium text-center">
                        แยกตาม รพ.
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleIcd10Rows.length > 0 ? (
                      visibleIcd10Rows.map((item) => (
                        <TableRow
                          key={item.order}
                          onClick={() => setSelectedIcd10Detail(item)}
                          className="hover:bg-muted/40 cursor-pointer transition-colors"
                        >
                          <TableCell className="text-center font-medium text-muted-foreground tabular-nums">
                            {item.order}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {item.category}
                          </TableCell>
                          <TableCell className="text-foreground font-medium">
                            {item.name}
                          </TableCell>
                          <TableCell>
                            <span className="inline-flex items-center gap-1.5">
                              <DiseaseColorIcon
                                diagcode={item.icd10Label}
                                group={item.category}
                              />
                              <Badge variant="outline" className="font-mono text-xs">
                                {item.icd10Label}
                              </Badge>
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {item.matchedCodes.length > 0 ? (
                              item.matchedCodes.join(", ")
                            ) : (
                              <span className="text-muted-foreground/60 font-sans">
                                ยังไม่มีข้อมูลจาก ETL
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground tabular-nums">
                            {item.totalCases.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-center">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedIcd10Detail(item);
                              }}
                            >
                              <Eye className="w-3.5 h-3.5 mr-1.5" />
                              รายละเอียด
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="text-center py-6 text-muted-foreground"
                        >
                          ไม่พบข้อมูลรหัส ICD-10 ตามเงื่อนไขที่เลือก
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section: Data Table */}
        <Card className="border border-border/80 bg-card shadow-sm overflow-hidden py-0 gap-0">
          <CardHeader className="bg-gradient-to-r from-blue-800 to-blue-600 dark:from-slate-900 dark:to-slate-800/90 dark:border-b dark:border-slate-800 py-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div className="space-y-1">
                <CardTitle className="text-white text-base font-semibold">
                  ตารางข้อมูลรายวัน
                </CardTitle>
                <CardDescription className="text-blue-100 dark:text-slate-400">
                  {!loading.table &&
                    `แสดง ${rawData.length} จากทั้งหมด ${totalCount.toLocaleString()} รายการ (ฐานข้อมูลสรุประดับจังหวัด/อำเภอ)`}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport("csv")}
                  disabled={loading.table || rawData.length === 0}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport("xlsx")}
                  disabled={loading.table || rawData.length === 0}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                >
                  <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                  XLSX
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 pb-6">
            {loading.table ? (
              <div className="space-y-2">
                {[...Array(10)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-md" />
                ))}
              </div>
            ) : rawData.length > 0 ? (
              <>
                <div className="rounded-lg border border-border/80 overflow-x-auto">
                  <Table className="bg-card min-w-full">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="text-muted-foreground font-medium">
                          วันที่
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          รหัส รพ.
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          ชื่อ รพ.
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          จังหวัด
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          อำเภอ
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          รหัสโรค
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          คำอธิบาย ICD-10
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium">
                          กลุ่มอาการ
                        </TableHead>
                        <TableHead className="text-muted-foreground font-medium text-right">
                          จำนวน
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rawData.map((row, index) => (
                        <TableRow
                          key={`${row.hospcode}-${row.date_serv}-${row.diagcode}-${index}`}
                          className="hover:bg-muted/40 transition-colors"
                        >
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {formatDateServ(row.date_serv)}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {row.hospcode}
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            <span className="inline-flex items-center gap-2">
                              <HospitalColorDot hospcode={row.hospcode} />
                              <span>{row.hosname}</span>
                            </span>
                          </TableCell>
                          <TableCell>{row.provname}</TableCell>
                          <TableCell>{row.dist_name_th}</TableCell>
                          <TableCell>
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-foreground">
                              <DiseaseColorIcon
                                diagcode={row.diagcode}
                                group={row.groupname}
                              />
                              <span>{row.diagcode}</span>
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-foreground/90 max-w-[260px]">
                            {getIcd10Description(row.diagcode) || "-"}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {row.groupname}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground tabular-nums">
                            {row.total_count}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 mt-4">
                  <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <span>แสดง</span>
                      <Select
                        value={itemsPerPage.toString()}
                        onValueChange={(val) => {
                          setItemsPerPage(Number(val));
                          setCurrentPage(1);
                        }}
                        disabled={loading.table}
                      >
                        <SelectTrigger className="w-[84px] h-9 border-input bg-background text-foreground">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[10, 20, 50, 100].map((size) => (
                            <SelectItem key={size} value={size.toString()}>
                              {size}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span>รายการ/หน้า</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span>หน้า</span>
                      <Select
                        value={currentPage.toString()}
                        onValueChange={(val) => setCurrentPage(Number(val))}
                        disabled={loading.table}
                      >
                        <SelectTrigger className="w-[96px] h-9 border-input bg-background text-foreground">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-[260px]">
                          {pageOptions.map((pageNum) => (
                            <SelectItem
                              key={pageNum}
                              value={pageNum.toString()}
                            >
                              {pageNum.toLocaleString()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span>จาก {totalPages.toLocaleString()} หน้า</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
                      disabled={currentPage === 1 || loading.table}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                      }
                      disabled={currentPage === totalPages || loading.table}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center bg-muted/30 rounded-xl border border-dashed border-border">
                <Search className="w-10 h-10 text-muted-foreground/60 mb-3" />
                <h3 className="text-base font-medium text-foreground">
                  ไม่พบข้อมูล
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  ลองเปลี่ยนเงื่อนไขการค้นหาของคุณ
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog: Hospital Breakdown by Disease/Symptom */}
      <Dialog
        open={Boolean(selectedHospitalDetail)}
        onOpenChange={(open) => {
          if (!open) setSelectedHospitalDetail(null);
        }}
      >
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto bg-card border-border">
          {selectedHospitalDetail && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                  <div>
                    <DialogTitle className="text-foreground text-lg flex items-center gap-2">
                      <HospitalColorDot
                        hospcode={selectedHospitalDetail.hospcode}
                      />
                      <span>
                        {selectedHospitalDetail.name} (รหัส:{" "}
                        {selectedHospitalDetail.hospcode})
                      </span>
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-muted-foreground">
                      อ.{selectedHospitalDetail.district} จ.
                      {selectedHospitalDetail.provname} • ผู้ป่วยรวม{" "}
                      <strong className="text-foreground">
                        {selectedHospitalDetail.totalCases.toLocaleString()}
                      </strong>{" "}
                      ราย
                    </DialogDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleExportHospitalDetail(
                          selectedHospitalDetail,
                          "csv",
                        )
                      }
                    >
                      <Download className="w-4 h-4 mr-1.5" />
                      CSV
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleExportHospitalDetail(
                          selectedHospitalDetail,
                          "xlsx",
                        )
                      }
                    >
                      <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                      XLSX
                    </Button>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-6 mt-2">
                {/* Summary by Group */}
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-2">
                    สรุปจำนวนผู้ป่วยแยกตามกลุ่มอาการ/โรค
                  </h4>
                  <div className="rounded-lg border border-border/80 overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow>
                          <TableHead className="text-muted-foreground">
                            กลุ่มอาการ/โรค
                          </TableHead>
                          <TableHead className="text-muted-foreground text-right">
                            จำนวนผู้ป่วย
                          </TableHead>
                          <TableHead className="text-muted-foreground text-right">
                            สัดส่วน (%)
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedHospitalDetail.byGroup.length > 0 ? (
                          selectedHospitalDetail.byGroup.map((g) => {
                            const pctValue =
                              selectedHospitalDetail.totalCases > 0
                                ? (g.totalCases /
                                    selectedHospitalDetail.totalCases) *
                                  100
                                : 0;
                            const groupColor = getDiseaseGroupColor(
                              g.groupname,
                            );
                            return (
                              <TableRow key={g.groupname}>
                                <TableCell className="text-foreground font-medium">
                                  <span className="inline-flex items-center gap-2">
                                    <DiseaseColorIcon color={groupColor} />
                                    <span>{g.groupname}</span>
                                  </span>
                                </TableCell>
                                <TableCell className="text-right font-semibold text-foreground tabular-nums">
                                  {g.totalCases.toLocaleString()}
                                </TableCell>
                                <TableCell className="text-right">
                                  <PercentageProgressBar
                                    value={pctValue}
                                    color={groupColor}
                                  />
                                </TableCell>
                              </TableRow>
                            );
                          })
                        ) : (
                          <TableRow>
                            <TableCell
                              colSpan={3}
                              className="text-center py-4 text-muted-foreground"
                            >
                              ไม่มีข้อมูลผู้ป่วยตามตัวกรองที่เลือก
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Breakdown by 31 ICD-10 items */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h4 className="text-sm font-semibold text-foreground">
                      รายละเอียดแยกตามอาการโรค (ตารางรหัส ICD-10 เฝ้าระวัง 31
                      รายการ)
                    </h4>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAllHospitalIcd10((prev) => !prev)}
                    >
                      {showAllHospitalIcd10
                        ? "แสดงเฉพาะที่พบข้อมูล"
                        : "แสดงครบทั้ง 31 รายการ"}
                    </Button>
                  </div>
                  <div className="rounded-lg border border-border/80 overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow>
                          <TableHead className="text-muted-foreground w-14 text-center">
                            ลำดับ
                          </TableHead>
                          <TableHead className="text-muted-foreground">
                            หมวดอาการ/โรค
                          </TableHead>
                          <TableHead className="text-muted-foreground">
                            คำอธิบาย ICD-10 (อาการ/โรค)
                          </TableHead>
                          <TableHead className="text-muted-foreground">
                            รหัส ICD-10
                          </TableHead>
                          <TableHead className="text-muted-foreground">
                            รหัสใน DB
                          </TableHead>
                          <TableHead className="text-muted-foreground text-right">
                            จำนวนผู้ป่วย
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(showAllHospitalIcd10
                          ? selectedHospitalDetail.byIcd10
                          : selectedHospitalDetail.byIcd10.filter(
                              (i) => i.totalCases > 0,
                            )
                        ).map((item) => (
                          <TableRow key={item.order}>
                            <TableCell className="text-center text-muted-foreground tabular-nums">
                              {item.order}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {item.category}
                            </TableCell>
                            <TableCell className="text-foreground font-medium">
                              {item.name}
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-1.5">
                                <DiseaseColorIcon
                                  diagcode={item.icd10Label}
                                  group={item.category}
                                />
                                <Badge
                                  variant="outline"
                                  className="font-mono text-xs"
                                >
                                  {item.icd10Label}
                                </Badge>
                              </span>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground font-mono">
                              {item.matchedCodes.length > 0
                                ? item.matchedCodes.join(", ")
                                : "-"}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-foreground tabular-nums">
                              {item.totalCases.toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))}
                        {!showAllHospitalIcd10 &&
                          selectedHospitalDetail.byIcd10.every(
                            (i) => i.totalCases === 0,
                          ) && (
                            <TableRow>
                              <TableCell
                                colSpan={6}
                                className="text-center py-4 text-muted-foreground"
                              >
                                ไม่พบข้อมูลตามตัวกรองที่เลือก
                              </TableCell>
                            </TableRow>
                          )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: ICD-10 Breakdown by Hospital */}
      <Dialog
        open={Boolean(selectedIcd10Detail)}
        onOpenChange={(open) => {
          if (!open) setSelectedIcd10Detail(null);
        }}
      >
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto bg-card border-border">
          {selectedIcd10Detail && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                  <div>
                    <DialogTitle className="text-foreground text-lg flex items-center gap-2">
                      <DiseaseColorIcon
                        diagcode={selectedIcd10Detail.icd10Label}
                        group={selectedIcd10Detail.category}
                      />
                      <span>
                        ข้อที่ {selectedIcd10Detail.order}:{" "}
                        {selectedIcd10Detail.name} (
                        {selectedIcd10Detail.icd10Label})
                      </span>
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-muted-foreground">
                      หมวด: {selectedIcd10Detail.category} • ผู้ป่วยรวม{" "}
                      <strong className="text-foreground">
                        {selectedIcd10Detail.totalCases.toLocaleString()}
                      </strong>{" "}
                      ราย
                      {selectedIcd10Detail.matchedCodes.length > 0 &&
                        ` • รหัสใน DB: ${selectedIcd10Detail.matchedCodes.join(", ")}`}
                    </DialogDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleExportIcd10Detail(selectedIcd10Detail, "csv")
                      }
                    >
                      <Download className="w-4 h-4 mr-1.5" />
                      CSV
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleExportIcd10Detail(selectedIcd10Detail, "xlsx")
                      }
                    >
                      <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                      XLSX
                    </Button>
                  </div>
                </div>
              </DialogHeader>

              <div className="rounded-lg border border-border/80 overflow-x-auto mt-2">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="text-muted-foreground w-14 text-center">
                        ลำดับ
                      </TableHead>
                      <TableHead className="text-muted-foreground">
                        จังหวัด
                      </TableHead>
                      <TableHead className="text-muted-foreground">
                        อำเภอ
                      </TableHead>
                      <TableHead className="text-muted-foreground">
                        โรงพยาบาล
                      </TableHead>
                      <TableHead className="text-muted-foreground">
                        รหัส รพ.
                      </TableHead>
                      <TableHead className="text-muted-foreground">
                        รหัสใน DB
                      </TableHead>
                      <TableHead className="text-muted-foreground text-right">
                        จำนวนผู้ป่วย
                      </TableHead>
                      <TableHead className="text-muted-foreground text-right">
                        สัดส่วน (%)
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedIcd10Detail.byHospital.map((bh, idx) => {
                      const pctValue =
                        selectedIcd10Detail.totalCases > 0
                          ? (bh.totalCases / selectedIcd10Detail.totalCases) *
                            100
                          : 0;
                      const hospColor = getHospitalColor(bh.hospcode);
                      return (
                        <TableRow key={bh.hospcode}>
                          <TableCell className="text-center text-muted-foreground tabular-nums">
                            {idx + 1}
                          </TableCell>
                          <TableCell>{bh.provname}</TableCell>
                          <TableCell>{bh.district}</TableCell>
                          <TableCell className="font-medium text-foreground">
                            <span className="inline-flex items-center gap-2">
                              <HospitalColorDot hospcode={bh.hospcode} />
                              <span>{bh.name}</span>
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-xs">
                              {bh.hospcode}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {bh.matchedCodes.length > 0
                              ? bh.matchedCodes.join(", ")
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground tabular-nums">
                            {bh.totalCases.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right">
                            <PercentageProgressBar
                              value={pctValue}
                              color={hospColor}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
