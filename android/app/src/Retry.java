package il.co.vivilonot.wa;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class Retry extends JobService {
  @Override public boolean onStartJob(JobParameters p) {
    if (p.getJobId() == Sender.PULSE) { Sender.add(this, "+", "", ""); }
    Sender.POOL.execute(() -> jobFinished(p, !Sender.drain(getApplicationContext())));
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return true; }
}
