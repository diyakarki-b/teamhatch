interface Shift {
  id: number;
  createdAt: string;
  startAt: string;
  endAt: string;
  workplaceId: number;
  workerId: number | null;
  cancelledAt: string | null;
}

interface Workplace {
  id: number;
  name: string;
  status: number;
}

interface ApiResponse<T> {
  data: T[];
  links?: {
    next?: string;
  };
}

const API_BASE_URL = 'http://localhost:3000';

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return await response.json();
}

async function fetchAllShifts(): Promise<Shift[]> {
  const shifts: Shift[] = [];
  let nextUrl: string | null = `${API_BASE_URL}/shifts`;
  
  while (nextUrl) {
    const response: ApiResponse<Shift> = await fetchJson<ApiResponse<Shift>>(nextUrl);
    shifts.push(...response.data);
    
    nextUrl = response.links?.next || null;
  }
  
  return shifts;
}

async function fetchAllWorkplaces(): Promise<Workplace[]> {
  const workplaces: Workplace[] = [];
  let nextUrl: string | null = `${API_BASE_URL}/workplaces`;
  
  while (nextUrl) {
    const response: ApiResponse<Workplace> = await fetchJson<ApiResponse<Workplace>>(nextUrl);
    workplaces.push(...response.data);
    
    nextUrl = response.links?.next || null;
  }
  
  return workplaces;
}

function isShiftCompleted(shift: Shift): boolean {
  const now = new Date();
  const endTime = new Date(shift.endAt);
  
  return (
    shift.workerId !== null && // shift was claimed
    endTime <= now && // shift has ended
    shift.cancelledAt === null // shift was not cancelled
  );
}

async function getTopWorkplaces(): Promise<{ name: string; shifts: number }[]> {
  const [shifts, workplaces] = await Promise.all([
    fetchAllShifts(),
    fetchAllWorkplaces()
  ]);
  
  // Filter for active workplaces (status 0)
  const activeWorkplaces = workplaces.filter(workplace => workplace.status === 0);
  
  // Create a map of workplace ID to workplace info
  const workplaceMap = new Map(
    activeWorkplaces.map(workplace => [workplace.id, workplace])
  );
  
  // Count completed shifts per active workplace
  const completedShiftsCount = new Map<number, number>();
  
  shifts
    .filter(shift => 
      isShiftCompleted(shift) && 
      workplaceMap.has(shift.workplaceId)
    )
    .forEach(shift => {
      const count = completedShiftsCount.get(shift.workplaceId) || 0;
      completedShiftsCount.set(shift.workplaceId, count + 1);
    });
  
  // Convert to array with workplace names and sort by shift count descending
  const result = Array.from(completedShiftsCount.entries())
    .map(([workplaceId, shiftCount]) => ({
      name: workplaceMap.get(workplaceId)!.name,
      shifts: shiftCount
    }))
    .sort((a, b) => b.shifts - a.shifts)
    .slice(0, 3); // Get top 3
  
  return result;
}

async function main() {
  try {
    const topWorkplaces = await getTopWorkplaces();
    console.log(JSON.stringify(topWorkplaces, null, 2));
  } catch (_error) {
    process.exit(1);
  }
}

main();
