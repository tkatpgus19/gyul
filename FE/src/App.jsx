import React, { useState, useMemo, useCallback, useEffect } from 'react';

// === 로컬 저장소 로드 함수 ===

const loadSelectedDates = () => {
    if (typeof window !== 'undefined') {
        const storedDates = localStorage.getItem('selectedDates');
        if (storedDates) {
            try {
                const dateArray = JSON.parse(storedDates);
                return new Set(dateArray.filter(d => typeof d === 'string' && d.match(/^\d{4}-\d{2}-\d{2}$/)));
            } catch (e) {
                console.error("Failed to parse selected dates from localStorage:", e);
            }
        }
    }
    return new Set();
};

const loadCumulativeTotal = () => {
    if (typeof window !== 'undefined') {
        const storedTotal = localStorage.getItem('cumulativeTotal');
        if (storedTotal) {
            return parseInt(storedTotal, 10) || 0;
        }
    }
    return 0;
};

const loadPaidStatusPerMonth = () => {
    if (typeof window !== 'undefined') {
        const storedStatus = localStorage.getItem('paidStatusPerMonth');
        if (storedStatus) {
            try {
                // 저장된 객체 내부의 배열을 다시 Set으로 변환
                const parsedStatus = JSON.parse(storedStatus);
                const result = {};
                for (const monthKey in parsedStatus) {
                    if (Object.hasOwnProperty.call(parsedStatus, monthKey)) {
                        result[monthKey] = new Set(parsedStatus[monthKey]);
                    }
                }
                return result;
            } catch (e) {
                console.error("Failed to parse paid status from localStorage:", e);
            }
        }
    }
    return {}; 
}


// === 유틸리티 함수 ===

const getDaysInMonth = (year, month) => {
    const date = new Date(year, month, 1);
    const startDayOfWeek = date.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < startDayOfWeek; i++) {
        days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(i);
    }
    return days;
};

const formatDateKey = (year, month, day) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const formatMonthKey = (year, month) => {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
};

const formatCurrency = (amount) => {
    return new Intl.NumberFormat('ko-KR', {
        style: 'currency',
        currency: 'KRW',
    }).format(amount);
};

const DAILY_REWARD = 5000; // 날짜당 획득 금액 (5,000원)

const App = () => {
    const today = new Date();
    const [currentMonth, setCurrentMonth] = useState(today.getMonth());
    const [currentYear, setCurrentYear] = useState(today.getFullYear());

    const [selectedDates, setSelectedDates] = useState(loadSelectedDates);
    const [cumulativeTotal, setCumulativeTotal] = useState(loadCumulativeTotal);
    const [paidStatusPerMonth, setPaidStatusPerMonth] = useState(loadPaidStatusPerMonth);

    // 메뉴바 상태 추가
    const [currentTab, setCurrentTab] = useState('calendar'); // 'calendar', 'exchange', 'chat', 'friends'

    // === 로컬 저장소 동기화 Effect ===

    useEffect(() => {
        localStorage.setItem('selectedDates', JSON.stringify(Array.from(selectedDates)));
    }, [selectedDates]);

    useEffect(() => {
        localStorage.setItem('cumulativeTotal', cumulativeTotal.toString());
    }, [cumulativeTotal]);

    useEffect(() => {
        const serializableStatus = {};
        for (const [monthKey, dateSet] of Object.entries(paidStatusPerMonth)) {
            serializableStatus[monthKey] = Array.from(dateSet); // Set을 Array로 변환하여 저장
        }
        localStorage.setItem('paidStatusPerMonth', JSON.stringify(serializableStatus));
    }, [paidStatusPerMonth]);

    // === 계산된 값 (Memoization) ===

    const days = useMemo(() => getDaysInMonth(currentYear, currentMonth), [currentYear, currentMonth]);
    const currentMonthKey = useMemo(() => formatMonthKey(currentYear, currentMonth), [currentYear, currentMonth]);

    const currentPaidDates = useMemo(() => {
        const paidDatesArray = paidStatusPerMonth[currentMonthKey] || [];
        return new Set(paidDatesArray); 
    }, [paidStatusPerMonth, currentMonthKey]);

    const currentTotalAmount = useMemo(() => {
        return selectedDates.size * DAILY_REWARD;
    }, [selectedDates.size]);

    // === 이벤트 핸들러 ===

    const handlePay = useCallback(() => {
        if (currentTotalAmount === 0) {
            console.log("납부할 금액이 없습니다.");
            return;
        }

        const newCumulativeTotal = cumulativeTotal + currentTotalAmount;
        setCumulativeTotal(newCumulativeTotal);
        
        setPaidStatusPerMonth(prevStatus => {
            const newStatus = { ...prevStatus };
            // 기존에 해당 월의 납부된 날짜가 Set이 아니라 Array로 저장되어 있을 수 있으므로 Set으로 변환
            const existingPaid = new Set(newStatus[currentMonthKey] || []);

            selectedDates.forEach(date => existingPaid.add(date));
            
            newStatus[currentMonthKey] = Array.from(existingPaid); // 다시 Array로 저장 (직렬화 때문)
            return newStatus;
        });

        setSelectedDates(new Set());
        
        console.log(`Successfully paid ${formatCurrency(currentTotalAmount)}. New cumulative total: ${formatCurrency(newCumulativeTotal)}`);
    }, [currentTotalAmount, cumulativeTotal, selectedDates, currentMonthKey]);

    const handleDateClick = useCallback((day) => {
        if (day === null) return;

        const dateKey = formatDateKey(currentYear, currentMonth, day);
        
        if (currentPaidDates.has(dateKey)) {
            console.log(`Date ${dateKey} is already paid.`);
            return;
        }
        
        setSelectedDates(prevDates => {
            const newDates = new Set(prevDates);
            if (newDates.has(dateKey)) {
                newDates.delete(dateKey);
            } else {
                newDates.add(dateKey);
            }
            return newDates;
        });
    }, [currentYear, currentMonth, currentPaidDates]);
    
    const goToPreviousMonth = useCallback(() => {
        setCurrentMonth(prevMonth => {
            if (prevMonth === 0) {
                setCurrentYear(prevYear => prevYear - 1);
                return 11;
            }
            return prevMonth - 1;
        });
    }, []);

    const goToNextMonth = useCallback(() => {
        setCurrentMonth(prevMonth => {
            if (prevMonth === 11) {
                setCurrentYear(prevYear => prevYear + 1);
                return 0;
            }
            return prevMonth + 1;
        });
    }, []);

    // 메뉴바 탭 클릭 핸들러
    const handleTabClick = useCallback((tabName) => {
        setCurrentTab(tabName);
        // 여기에 각 탭에 해당하는 콘텐츠를 보여주는 로직 추가
        console.log(`Switched to tab: ${tabName}`);
    }, []);

    // 기타 상수 (기존 유지)
    const monthNames = [
        '1월', '2월', '3월', '4월', '5월', '6월',
        '7월', '8월', '9월', '10월', '11월', '12월'
    ];
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    
    // === 렌더링 ===

    return (
        <>
            {/* 순수 CSS 스타일 정의 */}
            <style>
                {`
                    /* 기본 레이아웃 */
                    html, body, #root {
                        height: 100%;
                        margin: 0;
                        padding: 0;
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
                    }
                    .app-wrapper {
                        display: flex;
                        flex-direction: column;
                        min-height: 100vh;
                        background-color: #f9fafb; /* gray-50 */
                    }
                    .main-content {
                        flex-grow: 1; /* 메인 콘텐츠가 남은 공간을 모두 차지하도록 */
                        display: flex;
                        justify-content: center;
                        padding: 1rem;
                        box-sizing: border-box; /* 패딩이 너비에 포함되도록 */
                    }

                    @media (min-width: 640px) {
                        .main-content {
                            align-items: flex-start; /* 데스크톱에서는 상단 정렬로 변경 */
                            padding: 2rem; 
                        }
                    }

                    .calendar-app-container {
                        width: 100%;
                        max-width: 56rem; /* 데스크톱에서 최대 너비 제한 */
                        background-color: white;
                        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); /* shadow-2xl */
                        border-radius: 0.75rem; /* rounded-xl */
                        padding: 1.5rem; /* 모바일 기본 패딩 */
                        border: 1px solid #f3f4f6; /* border border-gray-100 */
                        margin-bottom: 80px; /* 메뉴바 높이만큼 여백 확보 */
                    }
                    @media (min-width: 640px) {
                        .calendar-app-container {
                            padding: 2.5rem; /* sm:p-10 */
                            margin-bottom: 0; /* 데스크톱에서는 메뉴바가 고정되지 않으므로 여백 제거 */
                        }
                    }

                    /* 헤더 및 타이틀 */
                    .app-title {
                        font-size: 1.875rem; /* text-3xl */
                        font-weight: 800; /* font-extrabold */
                        color: #4f46e5; /* indigo-700 */
                        margin-bottom: 1.5rem; /* mb-6 */
                        text-align: center;
                    }

                    .app-subtitle {
                        color: #6b7280; /* gray-500 */
                        margin-bottom: 2rem; /* mb-8 */
                        text-align: center;
                    }

                    .calendar-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 1.5rem;
                    }

                    .month-display {
                        font-size: 1.875rem; /* text-3xl */
                        font-weight: 700; /* font-bold */
                        color: #1f2937; /* gray-800 */
                    }

                    .nav-button {
                        padding: 0.5rem;
                        border-radius: 9999px; /* rounded-full */
                        color: #4f46e5; /* indigo-600 */
                        background-color: transparent;
                        border: none;
                        cursor: pointer;
                        transition: all 0.15s ease-in-out;
                        min-width: 44px;
                        min-height: 44px;
                    }

                    .nav-button:hover {
                        background-color: #eef2ff; /* indigo-50 */
                    }
                    
                    /* 요일 이름 */
                    .day-names {
                        display: grid;
                        grid-template-columns: repeat(7, 1fr);
                        text-align: center;
                        font-size: 0.875rem; /* text-sm */
                        font-weight: 600; /* font-semibold */
                        color: #6b7280; /* gray-500 */
                        margin-bottom: 0.5rem; /* mb-2 */
                    }

                    .day-names > div {
                        padding-top: 0.5rem;
                        padding-bottom: 0.5rem;
                        border-radius: 0.5rem; /* rounded-lg */
                    }
                    .day-names > div:first-child {
                        color: #ef4444; /* text-red-500 (일요일) */
                    }
                    .day-names > div:last-child {
                        color: #3b82f6; /* text-blue-500 (토요일) */
                    }

                    /* 날짜 그리드 */
                    .date-grid {
                        display: grid;
                        grid-template-columns: repeat(7, 1fr);
                        gap: 0.25rem; /* 모바일 갭 */
                    }
                    @media (min-width: 640px) {
                        .date-grid {
                            gap: 0.5rem; /* 데스크톱 갭 증가 */
                        }
                    }

                    .date-cell-wrapper {
                        /* 1:1 비율을 유지하여 날짜 셀이 항상 정사각형이 되도록 함 */
                        aspect-ratio: 1 / 1;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }

                    .date-button {
                        width: 100%;
                        height: 100%;
                        font-size: 1.125rem; /* text-lg */
                        font-weight: 500; /* font-medium */
                        border-radius: 9999px; /* rounded-full */
                        background-color: white;
                        border: 1px solid transparent;
                        cursor: pointer;
                        transition: all 0.2s ease-in-out;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        padding: 0;
                        min-width: 2rem;
                        min-height: 2rem;
                        color: #1f2937; /* 기본 텍스트 색상 */
                    }
                    @media (min-width: 640px) {
                        .date-button {
                            width: 2.5rem; /* sm:w-10 */
                            height: 2.5rem; /* sm:h-10 */
                        }
                    }

                    /* 일반 날짜 텍스트 색상 */
                    .date-button.text-red { color: #dc2626; } /* red-600 */
                    .date-button.text-blue { color: #2563eb; } /* blue-600 */

                    /* 호버 상태 */
                    .date-button:not(.selected):not(.paid):hover {
                        background-color: #e0e7ff; /* indigo-100 */
                        color: #4338ca; /* indigo-700 */
                    }

                    /* 오늘 날짜 (선택되지 않은 경우) */
                    .date-button.today:not(.selected):not(.paid) {
                        border: 2px solid #6366f1; /* border-2 border-indigo-400 */
                        font-weight: 700; /* font-bold */
                    }

                    /* 선택된 날짜 */
                    .date-button.selected {
                        background-color: #6366f1; /* indigo-500 */
                        color: white;
                        font-weight: 700;
                        box-shadow: 0 0 0 4px rgba(165, 180, 252, 0.5); /* ring-4 ring-indigo-300 */
                        transform: scale(1.05);
                        border: none;
                    }
                    
                    /* 납부 완료된 날짜 */
                    .date-button.paid {
                        background-color: #10b981; /* green-500 */
                        color: white;
                        font-weight: 700;
                        cursor: not-allowed;
                        box-shadow: 0 0 0 4px rgba(52, 211, 153, 0.5); /* ring-4 ring-green-300 */
                        opacity: 0.9;
                    }
                    /* 납부 완료 날짜는 호버 효과 없음 */
                    .date-button.paid:hover {
                        background-color: #10b981;
                        color: white;
                    }

                    /* 빈 날짜(null)는 클릭 불가능하게 */
                    .date-button.disabled {
                        cursor: not-allowed;
                    }

                    /* 선택 목록 및 금액 표시 컨테이너 */
                    .selected-list-container {
                        margin-top: 2.5rem; /* mt-10 */
                        padding-top: 1.5rem; /* pt-6 */
                        border-top: 1px solid #e5e7eb; /* border-t border-gray-200 */
                    }

                    .list-title {
                        font-size: 1.25rem; /* text-xl */
                        font-weight: 600; /* font-semibold */
                        color: #374151; /* gray-700 */
                        margin-bottom: 1rem; /* mb-4 */
                    }
                    
                    /* 총 금액 표시 스타일 (현재 금액) */
                    .current-total-display {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        padding: 0.75rem 0; /* py-3 */
                        margin-bottom: 1rem; /* mb-4 */
                        border-bottom: 2px solid #e0e7ff; /* light indigo border */
                    }

                    /* 누적 금액 표시 스타일 */
                    .cumulative-display {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        padding: 0.5rem 1rem; /* 내부 패딩 추가 */
                        margin-top: 1.5rem; /* mt-6 */
                        margin-bottom: 1rem; /* mb-4 */
                        border-top: 1px solid #e5e7eb; /* border-t gray-200 */
                        border-bottom: 1px solid #e5e7eb; /* border-b gray-200 */
                        background-color: #f3f4f6; /* gray-100 */
                        border-radius: 0.5rem;
                    }

                    .cumulative-label {
                        font-size: 1.125rem; /* text-lg */
                        font-weight: 600; /* font-semibold */
                        color: #4f46e5; /* indigo-600 */
                    }

                    .cumulative-amount {
                        font-size: 1.625rem; /* slightly larger */
                        font-weight: 800; /* font-extrabold */
                        color: #3730a3; /* indigo-800 */
                    }
                    
                    .total-label {
                        font-size: 1rem; /* text-base */
                        font-weight: 500; /* font-medium */
                        color: #4b5563; /* gray-700 */
                    }
                    
                    .current-amount {
                        font-size: 1.5rem; /* text-2xl */
                        font-weight: 700; /* font-bold */
                        color: #10b981; /* green-500 */
                    }
                    
                    .pay-button {
                        background-color: #4f46e5; /* indigo-600 */
                        color: white;
                        padding: 0.75rem 1.5rem;
                        border-radius: 0.5rem; /* rounded-lg */
                        font-weight: 600;
                        cursor: pointer;
                        border: none;
                        transition: background-color 0.2s;
                        display: block; /* 전체 너비 사용 */
                        width: 100%;
                        margin-top: 1rem;
                        font-size: 1.125rem; /* text-lg */
                    }
                    
                    .pay-button:disabled {
                        background-color: #9ca3af; /* gray-400 */
                        cursor: not-allowed;
                    }

                    .pay-button:not(:disabled):hover {
                        background-color: #3730a3; /* indigo-800 */
                    }

                    .tag-list {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 0.5rem; /* gap-2 */
                    }

                    .date-tag {
                        padding: 0.25rem 0.75rem; /* px-3 py-1 */
                        background-color: #e0e7ff; /* indigo-100 */
                        color: #3730a3; /* indigo-800 */
                        font-size: 0.875rem; /* text-sm */
                        font-weight: 500; /* font-medium */
                        border-radius: 9999px; /* rounded-full */
                        box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06); /* shadow-md */
                    }

                    .paid-tag { /* 납부 완료된 날짜 태그 스타일 */
                        background-color: #d1fae5; /* green-100 */
                        color: #065f46; /* green-900 */
                        font-weight: 600;
                    }

                    .no-selection {
                        color: #9ca3af; /* gray-400 */
                    }
                    .tag-group {
                        margin-top: 1rem;
                        padding: 1rem;
                        border: 1px solid #f3f4f6;
                        border-radius: 0.5rem;
                    }

                    /* === 메뉴바 스타일 === */
                    .bottom-navbar {
                        position: fixed; /* 하단 고정 */
                        bottom: 0;
                        left: 0;
                        width: 100%;
                        height: 70px; /* 메뉴바 높이 */
                        background-color: white;
                        border-top: 1px solid #e5e7eb; /* gray-200 */
                        display: flex;
                        justify-content: space-around; /* 탭 아이콘 균등 배분 */
                        align-items: center;
                        box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.08); /* 상단 그림자 */
                        z-index: 1000; /* 다른 요소 위에 오도록 */
                    }
                    /* 데스크톱에서는 메뉴바를 표시하지 않거나 다르게 처리할 수 있습니다. */
                    @media (min-width: 640px) {
                        .bottom-navbar {
                            display: none; /* 데스크톱에서는 메뉴바를 숨김 (혹은 다른 형태로) */
                        }
                        .calendar-app-container {
                            margin-bottom: 0; /* 데스크톱에서는 하단 여백 필요 없음 */
                        }
                    }

                    .nav-tab-button {
                        flex: 1; /* 공간 균등 배분 */
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        height: 100%;
                        background-color: transparent;
                        border: none;
                        cursor: pointer;
                        color: #9ca3af; /* gray-400, 기본 비활성 색상 */
                        font-size: 0.75rem; /* text-xs */
                        font-weight: 500;
                        transition: color 0.2s, transform 0.2s;
                        padding: 0; /* 내부 패딩 제거 */
                    }

                    .nav-tab-button:hover:not(.active) {
                        color: #6b7280; /* gray-500, 호버 시 조금 진하게 */
                        transform: translateY(-2px); /* 약간의 위로 올라가는 효과 */
                    }

                    .nav-tab-button.active {
                        color: #4f46e5; /* indigo-600, 활성 색상 */
                        font-weight: 600;
                        position: relative;
                        transform: translateY(-2px); /* 활성 탭도 약간 위로 */
                    }
                    .nav-tab-button.active svg {
                        fill: #4f46e5; /* 아이콘 색상도 활성 색상으로 */
                    }
                    /* 활성 탭 하단에 작은 밑줄 표시 */
                    .nav-tab-button.active::after {
                        content: '';
                        position: absolute;
                        bottom: 0;
                        width: 60%;
                        height: 3px;
                        background-color: #4f46e5;
                        border-radius: 2px 2px 0 0;
                    }

                    .nav-tab-button svg {
                        width: 24px;
                        height: 24px;
                        margin-bottom: 4px;
                        fill: #9ca3af; /* 아이콘 기본 색상 */
                        transition: fill 0.2s;
                    }
                    .nav-tab-button.active svg {
                        fill: #4f46e5;
                    }
                `}
            </style>

            <div className="app-wrapper">
                {/* 메인 콘텐츠 (기존 달력 앱) */}
                <div className="main-content">
                    <div className="calendar-app-container">
                        <h1 className="app-title">
                            🗓️ 날짜 선택 금액 계산기 (간단 납부)
                        </h1>
                        <p className="app-subtitle">
                            선택된 날짜당 **{formatCurrency(DAILY_REWARD)}**이(가) 적립됩니다.
                            <br/> 납부 시 해당 월에 선택된 날짜는 **<span style={{color: '#10b981'}}>초록색</span>**으로 표시되고 선택/해제가 불가능해집니다.
                        </p>

                        {/* 달력 헤더 */}
                        <div className="calendar-header">
                            <button
                                onClick={goToPreviousMonth}
                                className="nav-button"
                                aria-label="이전 달"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style={{width: '1.5rem', height: '1.5rem'}}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                            </button>
                            
                            <div className="month-display">
                                {currentYear}년 {monthNames[currentMonth]}
                            </div>

                            <button
                                onClick={goToNextMonth}
                                className="nav-button"
                                aria-label="다음 달"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style={{width: '1.5rem', height: '1.5rem'}}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                            </button>
                        </div>
                        
                        {/* 요일 이름 */}
                        <div className="day-names">
                            {dayNames.map((day) => (
                                <div key={day}>
                                    {day}
                                </div>
                            ))}
                        </div>

                        {/* 날짜 그리드 */}
                        <div className="date-grid">
                            {days.map((day, index) => {
                                const dateKey = day !== null ? formatDateKey(currentYear, currentMonth, day) : null;
                                const isSelected = day !== null && selectedDates.has(dateKey); // 미납 (보라색)
                                const isPaid = day !== null && currentPaidDates.has(dateKey); // 납부 완료 (초록색)
                                const isDisabled = isPaid; // 납부 완료된 날짜는 클릭 불가

                                const isToday = day !== null && dateKey === formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
                                
                                const dayOfWeekIndex = index % 7;
                                let dayTextColorClass = '';
                                if (!isPaid && !isSelected) {
                                    if (dayOfWeekIndex === 0) {
                                        dayTextColorClass = 'text-red';
                                    } else if (dayOfWeekIndex === 6) {
                                        dayTextColorClass = 'text-blue';
                                    }
                                }

                                return (
                                    <div 
                                        key={index}
                                        className="date-cell-wrapper"
                                    >
                                        {day !== null ? (
                                            <button
                                                onClick={() => handleDateClick(day)}
                                                className={`
                                                    date-button 
                                                    ${dayTextColorClass}
                                                    ${isPaid ? 'paid' : isSelected ? 'selected' : ''}
                                                    ${isToday ? 'today' : ''}
                                                    ${isDisabled ? 'disabled' : ''}
                                                `}
                                                aria-label={`${currentYear}년 ${currentMonth + 1}월 ${day}일`}
                                                disabled={isDisabled}
                                            >
                                                {day}
                                            </button>
                                        ) : (
                                            <div className="date-button disabled" style={{visibility: 'hidden'}}></div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* 누적 금액 표시 */}
                        <div className="cumulative-display">
                            <span className="cumulative-label">💰 총 누적 납부 금액:</span>
                            <span className="cumulative-amount">{formatCurrency(cumulativeTotal)}</span>
                        </div>

                        {/* 선택된 날짜 목록 및 금액 표시 */}
                        <div className="selected-list-container">
                            <h3 className="list-title">
                                📅 현재 기간 선택 ({selectedDates.size}일)
                            </h3>
                            
                            {/* 현재 총 금액 표시 */}
                            <div className="current-total-display">
                                <span className="total-label">현재 적립 금액:</span>
                                <span className="current-amount">{formatCurrency(currentTotalAmount)}</span>
                            </div>

                            {/* 납부 버튼 */}
                            <button
                                onClick={handlePay}
                                className="pay-button"
                                disabled={currentTotalAmount === 0}
                            >
                                {currentTotalAmount > 0 ? `${formatCurrency(currentTotalAmount)} 납부하고 금액 초기화` : '납부할 금액이 없습니다'}
                            </button>

                            {/* 미납 선택 날짜 목록 */}
                            <div className="tag-group">
                                <h4 className="list-title" style={{fontSize: '1rem', marginBottom: '0.5rem', color: '#4f46e5'}}>
                                    미납된 선택 날짜
                                </h4>
                                <div className="tag-list">
                                    {Array.from(selectedDates).sort().map(dateKey => (
                                        <span 
                                            key={dateKey}
                                            className="date-tag"
                                        >
                                            {dateKey}
                                        </span>
                                    ))}
                                    {selectedDates.size === 0 && (
                                        <p className="no-selection">선택된 날짜가 없습니다.</p>
                                    )}
                                </div>
                            </div>

                            {/* 납부 완료된 날짜 목록 (월별로 표시) */}
                            <div className="tag-group">
                                <h4 className="list-title" style={{fontSize: '1rem', marginBottom: '0.5rem', color: '#10b981'}}>
                                    납부 완료된 날짜 ({currentMonthKey})
                                </h4>
                                <div className="tag-list">
                                    {Array.from(currentPaidDates).sort().map(dateKey => (
                                        <span 
                                            key={dateKey}
                                            className="date-tag paid-tag"
                                        >
                                            {dateKey}
                                        </span>
                                    ))}
                                    {currentPaidDates.size === 0 && (
                                        <p className="no-selection">현재 월에 납부 완료된 날짜가 없습니다.</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 하단 메뉴바 */}
                <footer className="bottom-navbar">
                    <button 
                        className={`nav-tab-button ${currentTab === 'calendar' ? 'active' : ''}`}
                        onClick={() => handleTabClick('calendar')}
                        aria-label="달력"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M19 4h-2V2h-2v2H9V2H7v2H5c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2h14c1.103 0 2-.897 2-2V6c0-1.103-.897-2-2-2zm-1 16H6V8h13.999L20 20.001z"/></svg>
                        <span>달력</span>
                    </button>
                    <button 
                        className={`nav-tab-button ${currentTab === 'exchange' ? 'active' : ''}`}
                        onClick={() => handleTabClick('exchange')}
                        aria-label="환율"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M21 21V7a2 2 0 0 0-2-2h-3V3h-2v2H8V3H6v2H2c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2h19c1.103 0 2-.897 2-2zM4 9h17v10H4z"/><path d="m14 13-2 2-2-2 1-1h2l1 1zm-4 3h4v-1h-4v1z"/></svg>
                        <span>환율</span>
                    </button>
                    <button 
                        className={`nav-tab-button ${currentTab === 'chat' ? 'active' : ''}`}
                        onClick={() => handleTabClick('chat')}
                        aria-label="채팅"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M20 2H4c-1.103 0-2 .897-2 2v12c0 1.103.897 2 2 2h14l4 4V4c0-1.103-.897-2-2-2zm-2 10H6v-2h12v2zm0-3H6V7h12v2z"/></svg>
                        <span>채팅</span>
                    </button>
                    <button 
                        className={`nav-tab-button ${currentTab === 'friends' ? 'active' : ''}`}
                        onClick={() => handleTabClick('friends')}
                        aria-label="친구"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2a5 5 0 1 0 5 5 5 5 0 0 0-5-5zm0 8a3 3 0 1 1 3-3 3 3 0 0 1-3 3zm9 11v-1a7 7 0 0 0-7-7h-4a7 7 0 0 0-7 7v1h2v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1z"/></svg>
                        <span>친구</span>
                    </button>
                </footer>
            </div>
        </>
    );
};

export default App;