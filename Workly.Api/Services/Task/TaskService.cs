using Microsoft.EntityFrameworkCore;
using Workly.Api.Data;
using Workly.Api.Dtos.Task;
using Workly.Api.Models;
using Workly.Api.Services;
using Workly.Api.Services.Notifications;
using TaskModel = Workly.Api.Models.Tasks;

namespace Workly.Api.Services.Tasks;

public sealed class TaskService(
    WorklyDbContext context,
    INotificationService notificationService
) : ITaskService
{
    public Task<List<TaskResDto>> GetTasksAsync(
        Guid userId,
        CancellationToken cancellationToken) =>
        AccessibleTasks(userId)
            .AsNoTracking()
            .Select(task => ToDto(task))
            .ToListAsync(cancellationToken);

    public async Task<ServiceResult<TaskResDto>> GetTaskByIdAsync(
        Guid id,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var task = await AccessibleTasks(userId)
            .AsNoTracking()
            .FirstOrDefaultAsync(task => task.Id == id, cancellationToken);

        return task is null
            ? ServiceResult<TaskResDto>.Failure(ServiceError.NotFound, "Task not found.")
            : ServiceResult<TaskResDto>.Success(ToDto(task));
    }

    public async Task<ServiceResult<TaskResDto>> CreateTaskAsync(
        CreateTaskDto newTask,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (newTask.ProjectId == Guid.Empty ||
            newTask.AssignedTo == Guid.Empty ||
            string.IsNullOrWhiteSpace(newTask.Title))
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.Invalid,
                "ProjectId, AssignedTo and Title are required.");
        }

        var project = await FindAccessibleProject(
            newTask.ProjectId,
            userId,
            cancellationToken);

        if (project is null)
            return ServiceResult<TaskResDto>.Failure(ServiceError.NotFound, "Project not found.");

        if (!await IsOrganizationManager(project.OrganizationId, userId, cancellationToken))
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.Forbidden,
                "Only organization admins and owners can create tasks.");
        }

        var assigneeIsMember = await IsMemberOfOrganization(
            project.OrganizationId,
            newTask.AssignedTo,
            cancellationToken);

        if (!assigneeIsMember)
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.Invalid,
                "The assigned user must belong to the project's organization.");
        }

        var task = new TaskModel
        {
            Id = Guid.NewGuid(),
            Title = newTask.Title.Trim(),
            ProjectId = project.Id,
            Description = newTask.Description,
            Status = newTask.Status,
            Priority = string.IsNullOrWhiteSpace(newTask.Priority)
                ? "medium"
                : newTask.Priority.Trim(),
            DueDate = newTask.DueDate,
            AssignedTo = newTask.AssignedTo,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        context.Task.Add(task);
        await notificationService.AddForOrganizationAsync(
            project.OrganizationId,
            [task.AssignedTo],
            "task.assigned",
            "Task assigned",
            $"\"{task.Title}\" has been assigned to a team member.",
            "task",
            task.Id,
            cancellationToken);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<TaskResDto>.Success(ToDto(task));
    }

    public async Task<ServiceResult<TaskResDto>> UpdateTaskAsync(
        Guid id,
        UpdateTaskDto updatedTask,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (updatedTask.ProjectId == Guid.Empty ||
            updatedTask.AssignedTo == Guid.Empty ||
            string.IsNullOrWhiteSpace(updatedTask.Title))
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.Invalid,
                "ProjectId, AssignedTo and Title are required.");
        }

        var task = await AccessibleTasks(userId)
            .FirstOrDefaultAsync(task => task.Id == id, cancellationToken);

        if (task is null)
            return ServiceResult<TaskResDto>.Failure(ServiceError.NotFound, "Task not found.");

        var previousStatus = task.Status;
        var previousAssignee = task.AssignedTo;
        var existingProject = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(project => project.Id == task.ProjectId, cancellationToken);
        if (existingProject is null ||
            !await IsOrganizationManager(existingProject.OrganizationId, userId, cancellationToken))
        {
            return ServiceResult<TaskResDto>.Failure(ServiceError.Forbidden);
        }

        var targetProject = await FindAccessibleProject(
            updatedTask.ProjectId,
            userId,
            cancellationToken);

        if (targetProject is null)
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.NotFound,
                "Target project not found.");
        }

        if (targetProject.OrganizationId != existingProject.OrganizationId)
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.Invalid,
                "A task cannot be moved to another organization.");
        }

        var assigneeIsMember = await IsMemberOfOrganization(
            targetProject.OrganizationId,
            updatedTask.AssignedTo,
            cancellationToken);

        if (!assigneeIsMember)
        {
            return ServiceResult<TaskResDto>.Failure(
                ServiceError.Invalid,
                "The assigned user must belong to the target project's organization.");
        }

        task.Title = updatedTask.Title.Trim();
        task.ProjectId = targetProject.Id;
        task.Description = updatedTask.Description;
        task.Status = updatedTask.Status;
        if (!string.IsNullOrWhiteSpace(updatedTask.Priority))
        {
            task.Priority = updatedTask.Priority.Trim();
        }
        task.DueDate = updatedTask.DueDate;
        task.AssignedTo = updatedTask.AssignedTo;
        task.CompletedAt = updatedTask.Status == "completed"
            ? task.CompletedAt ?? DateTimeOffset.UtcNow
            : null;
        task.UpdatedAt = DateTimeOffset.UtcNow;

        if (previousStatus != task.Status)
        {
            await AddStatusChangeNotificationsAsync(
                existingProject.OrganizationId,
                task,
                userId,
                cancellationToken);
        }

        if (previousAssignee != task.AssignedTo)
        {
            await notificationService.AddForOrganizationAsync(
                existingProject.OrganizationId,
                [task.AssignedTo],
                "task.assigned",
                "Task assignment updated",
                $"\"{task.Title}\" has been assigned to a team member.",
                "task",
                task.Id,
                cancellationToken);
        }

        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<TaskResDto>.Success(ToDto(task));
    }

    public async Task<ServiceResult<bool>> UpdateTaskStatusAsync(
        Guid id,
        string status,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (status is not ("todo" or "in-progress" or "completed"))
        {
            return ServiceResult<bool>.Failure(
                ServiceError.Invalid,
                "Invalid task status.");
        }

        var task = await AccessibleTasks(userId)
            .FirstOrDefaultAsync(task => task.Id == id, cancellationToken);
        if (task is null)
            return ServiceResult<bool>.Failure(ServiceError.NotFound, "Task not found.");

        var project = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(project => project.Id == task.ProjectId, cancellationToken);
        if (project is null)
            return ServiceResult<bool>.Failure(ServiceError.NotFound, "Task not found.");

        if (task.Status == status)
            return ServiceResult<bool>.Success(true);

        var isManager = await IsOrganizationManager(
            project.OrganizationId,
            userId,
            cancellationToken);
        if (!isManager && task.AssignedTo != userId)
            return ServiceResult<bool>.Failure(ServiceError.Forbidden);

        task.Status = status;
        task.CompletedAt = status == "completed" ? DateTimeOffset.UtcNow : null;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        await AddStatusChangeNotificationsAsync(
            project.OrganizationId,
            task,
            userId,
            cancellationToken);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<bool>.Success(true);
    }

    public async Task<ServiceResult<bool>> DeleteTaskAsync(
        Guid id,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var task = await AccessibleTasks(userId)
            .FirstOrDefaultAsync(task => task.Id == id, cancellationToken);

        if (task is null)
            return ServiceResult<bool>.Failure(ServiceError.NotFound, "Task not found.");

        var project = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(project => project.Id == task.ProjectId, cancellationToken);
        if (project is null ||
            !await IsOrganizationManager(project.OrganizationId, userId, cancellationToken))
        {
            return ServiceResult<bool>.Failure(ServiceError.Forbidden);
        }

        context.Task.Remove(task);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<bool>.Success(true);
    }

    private IQueryable<TaskModel> AccessibleTasks(Guid userId) =>
        context.Task.Where(task =>
            context.Project.Any(project =>
                project.Id == task.ProjectId &&
                context.OrgMember.Any(member =>
                    member.OrganizationId == project.OrganizationId &&
                    member.UserId == userId)));

    private Task<Projects?> FindAccessibleProject(
        Guid projectId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.Project.FirstOrDefaultAsync(project =>
            project.Id == projectId &&
            context.OrgMember.Any(member =>
                member.OrganizationId == project.OrganizationId &&
                member.UserId == userId),
            cancellationToken);

    private Task<bool> IsMemberOfOrganization(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.OrgMember.AnyAsync(member =>
            member.OrganizationId == organizationId &&
            member.UserId == userId,
            cancellationToken);

    private Task<bool> IsOrganizationManager(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.OrgMember.AnyAsync(member =>
            member.OrganizationId == organizationId &&
            member.UserId == userId &&
            (member.Role == "owner" || member.Role == "admin"),
            cancellationToken);

    private Task AddStatusChangeNotificationsAsync(
        Guid organizationId,
        TaskModel task,
        Guid actorUserId,
        CancellationToken cancellationToken)
    {
        var statusLabel = task.Status switch
        {
            "in-progress" => "in progress",
            "completed" => "completed",
            _ => "to do"
        };
        var title = task.Status switch
        {
            "in-progress" => "Task started",
            "completed" => "Task completed",
            _ => "Task reopened"
        };

        return notificationService.AddForOrganizationAsync(
            organizationId,
            [task.AssignedTo, actorUserId],
            "task.status_changed",
            title,
            $"A task, \"{task.Title}\", is now {statusLabel}.",
            "task",
            task.Id,
            cancellationToken);
    }

    private static TaskResDto ToDto(TaskModel task) =>
        new(
            task.Id,
            task.Title,
            task.ProjectId,
            task.Description,
            task.Status,
            task.Priority,
            task.DueDate,
            task.CreatedAt,
            task.UpdatedAt,
            task.AssignedTo,
            task.CompletedAt);
}
