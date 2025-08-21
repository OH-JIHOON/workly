import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { works } from '@/lib/api/works.api';
import { cookies } from 'next/headers';
import type { UpdateWorkDto } from '@/types/work.types';
import { WorkStatus } from '@/types/work.types';

// GET /api/works/[id] - 단일 워크 조회
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {
            // SSR에서는 쿠키 설정 불가
          }
        }
      }
    );

    // 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) {
      console.error('Auth error:', authError);
      return NextResponse.json({ 
        error: '인증 확인 중 오류가 발생했습니다.',
        details: authError.message 
      }, { status: 401 });
    }
    
    if (!user) {
      return NextResponse.json({ 
        error: '로그인이 필요합니다. 다시 로그인해 주세요.' 
      }, { status: 401 });
    }

    const { id } = await params;
    console.log(`워크 조회 요청: ID=${id}, User=${user.id}`);

    // 먼저 기본 워크 데이터만 조회 (RLS 우회)
    const { data: workData, error: workError } = await supabase
      .from('works')
      .select('*')
      .eq('id', id)
      .single();

    if (workError) {
      console.error('워크 조회 오류:', workError);
      return NextResponse.json({ 
        error: '데이터베이스 조회 중 오류가 발생했습니다.',
        details: workError.message 
      }, { status: 500 });
    }

    if (!workData) {
      console.warn(`워크를 찾을 수 없음: ID=${id}`);
      return NextResponse.json({ 
        error: `워크를 찾을 수 없습니다. (ID: ${id})` 
      }, { status: 404 });
    }

    // 워크 소유권 확인 (담당자 또는 보고자인 경우에만 접근 허용)
    if (workData.assignee_id !== user.id && workData.reporter_id !== user.id) {
      console.warn(`권한 없음: User=${user.id}, Work=${workData.id}, Assignee=${workData.assignee_id}, Reporter=${workData.reporter_id}`);
      return NextResponse.json({ 
        error: '이 워크에 접근할 권한이 없습니다.' 
      }, { status: 403 });
    }

    // 권한 확인이 완료되면 works.get을 사용해서 전체 데이터 조회
    const { data, error } = await works.get(id, supabase);

    console.log('works.get 결과:', { 
      hasData: !!data, 
      hasError: !!error,
      errorMessage: error instanceof Error ? error.message : error,
      dataId: data?.id,
      dataTitle: data?.title
    });

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json({ 
        error: '데이터베이스 조회 중 오류가 발생했습니다.',
        details: error instanceof Error ? error.message : 'Unknown error' 
      }, { status: 500 });
    }

    if (!data) {
      console.warn(`워크 상세 데이터를 찾을 수 없음: ID=${id}`);
      return NextResponse.json({ 
        error: `워크 상세 데이터를 찾을 수 없습니다. (ID: ${id})` 
      }, { status: 404 });
    }

    console.log(`워크 조회 성공: ID=${data.id}, Title="${data.title}"`);
    return NextResponse.json({ data });

  } catch (error) {
    console.error(`GET /api/works/${id} error:`, error);
    return NextResponse.json(
      { error: '워크 조회 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

// PUT /api/works/[id] - 워크 업데이트
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {
            // SSR에서는 쿠키 설정 불가
          }
        }
      }
    );

    // 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
    }

    // 요청 본문 파싱
    const body: UpdateWorkDto = await request.json();

    // 권한 확인을 위해 먼저 워크 조회
    const { data: workData, error: workError } = await supabase
      .from('works')
      .select('assignee_id, reporter_id')
      .eq('id', id)
      .single();

    if (workError || !workData) {
      return NextResponse.json({ error: '워크를 찾을 수 없습니다.' }, { status: 404 });
    }

    // 권한 확인
    if (workData.assignee_id !== user.id && workData.reporter_id !== user.id) {
      return NextResponse.json({ error: '이 워크를 수정할 권한이 없습니다.' }, { status: 403 });
    }

    const { data, error } = await works.update(id, body, supabase);

    if (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: '워크를 찾을 수 없습니다.' }, { status: 404 });
    }

    return NextResponse.json({ data });

  } catch (error) {
    console.error(`PUT /api/works/${id} error:`, error);
    return NextResponse.json(
      { error: '워크 업데이트 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

// PATCH /api/works/[id] - 워크 상태 변경
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {
            // SSR에서는 쿠키 설정 불가
          }
        }
      }
    );

    // 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
    }

    // 요청 본문 파싱
    const { status } = await request.json();

    if (!status) {
      return NextResponse.json({ error: '상태값이 필요합니다.' }, { status: 400 });
    }

    // 권한 확인을 위해 먼저 워크 조회
    const { data: workData, error: workError } = await supabase
      .from('works')
      .select('assignee_id, reporter_id')
      .eq('id', id)
      .single();

    if (workError || !workData) {
      return NextResponse.json({ error: '워크를 찾을 수 없습니다.' }, { status: 404 });
    }

    // 권한 확인
    if (workData.assignee_id !== user.id && workData.reporter_id !== user.id) {
      return NextResponse.json({ error: '이 워크를 수정할 권한이 없습니다.' }, { status: 403 });
    }

    const { data, error } = await works.updateStatus(id, status as WorkStatus, supabase);

    if (error) {
      console.error('updateStatus error:', error);
      return NextResponse.json({ error: (error instanceof Error ? error.message : null) || '워크 상태 변경 중 오류가 발생했습니다.' }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: '워크를 찾을 수 없습니다.' }, { status: 404 });
    }

    return NextResponse.json({ data });

  } catch (error) {
    console.error(`PATCH /api/works/${id} error:`, error);
    return NextResponse.json(
      { error: '워크 상태 변경 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

// DELETE /api/works/[id] - 워크 삭제
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {
            // SSR에서는 쿠키 설정 불가
          }
        }
      }
    );

    // 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
    }
    
    // 권한 확인을 위해 먼저 워크 조회
    const { data: workData, error: workError } = await supabase
      .from('works')
      .select('assignee_id, reporter_id')
      .eq('id', id)
      .single();

    if (workError || !workData) {
      return NextResponse.json({ error: '워크를 찾을 수 없습니다.' }, { status: 404 });
    }

    // 권한 확인 - 삭제는 보고자만 가능하도록 제한
    if (workData.reporter_id !== user.id) {
      return NextResponse.json({ error: '워크를 삭제할 권한이 없습니다. 보고자만 삭제할 수 있습니다.' }, { status: 403 });
    }

    const { error } = await works.delete(id, supabase);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: '워크가 삭제되었습니다.' });

  } catch (error) {
    console.error(`DELETE /api/works/${id} error:`, error);
    return NextResponse.json(
      { error: '워크 삭제 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}