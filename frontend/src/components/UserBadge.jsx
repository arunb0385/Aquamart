// Shows who is logged in: a circle with the first letter of the name.
export const Avatar = ({ user, className = "size-8 text-base" }) => (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-white font-bold uppercase text-teal ${className}`}>{[...user.name.trim()][0]}</span>
);

export const UserInfo = ({ user, className = "" }) => (
    <div className={`flex items-center gap-3 ${className}`}>
        <Avatar user={user} className="size-11 !bg-teal text-xl !text-white" />
        <div className="min-w-0 leading-snug">
            <p className="truncate font-bold">{user.name}</p>
            <p className="truncate text-sm opacity-80" title={user.email}>{user.email}</p>
            <p className="text-sm font-semibold">{user.role}</p>
        </div>
    </div>
);
